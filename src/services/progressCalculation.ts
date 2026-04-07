import { supabase } from '../lib/supabase';

export interface DetailedProgressMetrics {
  overall: {
    percentage: number;
    completed: number;
    total: number;
    remaining: number;
  };
  orders: {
    total: number;
    pending: number;
    inTray: number;
    readyToBox: number;
    packing: number;
    complete: number;
  };
  items: {
    total: number;
    pending: number;
    inTray: number;
    packed: number;
    damaged: number;
  };
  boxes: {
    total: number;
    inProgress: number;
    complete: number;
  };
  phases: {
    scanToTray: {
      percentage: number;
      itemsScanned: number;
      itemsRemaining: number;
    };
    scanToBox: {
      percentage: number;
      itemsPacked: number;
      itemsRemaining: number;
    };
  };
  velocity: {
    itemsPerHour: number;
    ordersPerHour: number;
    estimatedCompletion: Date | null;
  };
  timestamp: Date;
}

class ProgressCalculationService {
  private sessionStartTime: Date | null = null;
  private initialItemCount: number = 0;
  private initialOrderCount: number = 0;

  async calculateDetailedProgress(orgId: string): Promise<DetailedProgressMetrics> {
    const [ordersData, itemsData, boxesData, scanLogsData] = await Promise.all([
      supabase
        .from('orders')
        .select('status, created_at')
        .eq('org_id', orgId),
      supabase
        .from('items')
        .select('status, condition, created_at')
        .eq('org_id', orgId),
      supabase
        .from('boxes')
        .select('status, created_at')
        .eq('org_id', orgId),
      supabase
        .from('scan_logs')
        .select('scanned_at')
        .eq('org_id', orgId)
        .order('scanned_at', { ascending: true })
        .limit(1)
    ]);

    const orders = ordersData.data || [];
    const items = itemsData.data || [];
    const boxes = boxesData.data || [];
    const scanLogs = scanLogsData.data || [];

    if (scanLogs.length > 0 && !this.sessionStartTime) {
      this.sessionStartTime = new Date(scanLogs[0].scanned_at);
      this.initialItemCount = items.length;
      this.initialOrderCount = orders.length;
    }

    const orderMetrics = {
      total: orders.length,
      pending: orders.filter(o => o.status === 'pending').length,
      inTray: orders.filter(o => o.status === 'in_tray').length,
      readyToBox: orders.filter(o => o.status === 'ready_to_box').length,
      packing: orders.filter(o => o.status === 'packing').length,
      complete: orders.filter(o => o.status === 'complete').length
    };

    const itemMetrics = {
      total: items.length,
      pending: items.filter(i => i.status === 'pending').length,
      inTray: items.filter(i => i.status === 'in_tray' || i.status === 'on_floor').length,
      packed: items.filter(i => i.status === 'packed').length,
      damaged: items.filter(i => i.condition === 'damaged').length
    };

    const boxMetrics = {
      total: boxes.length,
      inProgress: boxes.filter(b => b.status === 'packing').length,
      complete: boxes.filter(b => b.status === 'complete').length
    };

    const overallPercentage = orderMetrics.total > 0
      ? Math.round((orderMetrics.complete / orderMetrics.total) * 100)
      : 0;

    const itemsScanned = itemMetrics.inTray + itemMetrics.packed;
    const scanToTrayPercentage = itemMetrics.total > 0
      ? Math.round((itemsScanned / itemMetrics.total) * 100)
      : 0;

    const scanToBoxPercentage = itemMetrics.total > 0
      ? Math.round((itemMetrics.packed / itemMetrics.total) * 100)
      : 0;

    const velocity = this.calculateVelocity(
      itemMetrics.packed,
      orderMetrics.complete,
      itemMetrics.total,
      orderMetrics.total
    );

    return {
      overall: {
        percentage: overallPercentage,
        completed: orderMetrics.complete,
        total: orderMetrics.total,
        remaining: orderMetrics.total - orderMetrics.complete
      },
      orders: orderMetrics,
      items: itemMetrics,
      boxes: boxMetrics,
      phases: {
        scanToTray: {
          percentage: scanToTrayPercentage,
          itemsScanned,
          itemsRemaining: itemMetrics.total - itemsScanned
        },
        scanToBox: {
          percentage: scanToBoxPercentage,
          itemsPacked: itemMetrics.packed,
          itemsRemaining: itemMetrics.total - itemMetrics.packed
        }
      },
      velocity,
      timestamp: new Date()
    };
  }

  private calculateVelocity(
    itemsPacked: number,
    ordersComplete: number,
    totalItems: number,
    totalOrders: number
  ) {
    if (!this.sessionStartTime) {
      return {
        itemsPerHour: 0,
        ordersPerHour: 0,
        estimatedCompletion: null
      };
    }

    const elapsedHours = (Date.now() - this.sessionStartTime.getTime()) / (1000 * 60 * 60);

    if (elapsedHours === 0) {
      return {
        itemsPerHour: 0,
        ordersPerHour: 0,
        estimatedCompletion: null
      };
    }

    const itemsPerHour = Math.round(itemsPacked / elapsedHours);
    const ordersPerHour = Math.round(ordersComplete / elapsedHours);

    let estimatedCompletion: Date | null = null;
    if (itemsPerHour > 0 && totalItems > itemsPacked) {
      const remainingItems = totalItems - itemsPacked;
      const hoursRemaining = remainingItems / itemsPerHour;
      estimatedCompletion = new Date(Date.now() + hoursRemaining * 60 * 60 * 1000);
    }

    return {
      itemsPerHour,
      ordersPerHour,
      estimatedCompletion
    };
  }

  resetSession() {
    this.sessionStartTime = null;
    this.initialItemCount = 0;
    this.initialOrderCount = 0;
  }

  async getRecentActivity(orgId: string, limit: number = 10) {
    const { data } = await supabase
      .from('scan_logs')
      .select('*, items(*), orders(*)')
      .eq('org_id', orgId)
      .order('scanned_at', { ascending: false })
      .limit(limit);

    return data || [];
  }

  async getProgressSnapshot(orgId: string) {
    const metrics = await this.calculateDetailedProgress(orgId);

    return {
      ...metrics,
      summary: {
        status: this.getProgressStatus(metrics.overall.percentage),
        message: this.getProgressMessage(metrics)
      }
    };
  }

  private getProgressStatus(percentage: number): 'not_started' | 'in_progress' | 'nearly_complete' | 'complete' {
    if (percentage === 0) return 'not_started';
    if (percentage === 100) return 'complete';
    if (percentage >= 90) return 'nearly_complete';
    return 'in_progress';
  }

  private getProgressMessage(metrics: DetailedProgressMetrics): string {
    const { overall, orders, items } = metrics;

    if (overall.percentage === 100) {
      return 'All orders complete!';
    }

    if (overall.percentage === 0) {
      return 'Ready to start scanning';
    }

    if (orders.pending > 0) {
      return `${orders.pending} orders awaiting scan`;
    }

    if (orders.readyToBox > 0 || orders.packing > 0) {
      return `${orders.readyToBox + orders.packing} orders ready to pack`;
    }

    return `${overall.remaining} orders remaining`;
  }
}

export const progressCalculationService = new ProgressCalculationService();
