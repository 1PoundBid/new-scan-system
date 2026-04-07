import { supabase } from '../lib/supabase';

interface ScanPattern {
  recentScans: string[];
  errorCount: number;
  lastErrorTime: Date | null;
  scanRate: number;
  idleTime: number;
}

interface FeedbackIntensity {
  visual: 'low' | 'medium' | 'high';
  audio: 'low' | 'medium' | 'high';
  voice: 'normal' | 'urgent';
}

class ContextAwareFeedbackService {
  private scanPattern: ScanPattern = {
    recentScans: [],
    errorCount: 0,
    lastErrorTime: null,
    scanRate: 0,
    idleTime: 0
  };

  private lastScanTime: Date = new Date();
  private idleTimer: NodeJS.Timeout | null = null;
  private performanceMetrics: { timestamp: Date; success: boolean }[] = [];

  recordScan(success: boolean, itemId: string) {
    const now = new Date();
    this.scanPattern.recentScans.push(itemId);

    if (this.scanPattern.recentScans.length > 20) {
      this.scanPattern.recentScans.shift();
    }

    if (!success) {
      this.scanPattern.errorCount++;
      this.scanPattern.lastErrorTime = now;
    }

    this.performanceMetrics.push({ timestamp: now, success });
    if (this.performanceMetrics.length > 50) {
      this.performanceMetrics.shift();
    }

    const timeSinceLastScan = now.getTime() - this.lastScanTime.getTime();
    this.scanPattern.scanRate = 1000 / timeSinceLastScan;
    this.lastScanTime = now;
    this.scanPattern.idleTime = 0;

    this.resetIdleTimer();
  }

  private resetIdleTimer() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }

    this.idleTimer = setTimeout(() => {
      this.scanPattern.idleTime += 30;
    }, 30000);
  }

  getIdleTime(): number {
    return this.scanPattern.idleTime;
  }

  detectUnusualPattern(): { isUnusual: boolean; message: string } {
    if (this.scanPattern.recentScans.length < 5) {
      return { isUnusual: false, message: '' };
    }

    const uniqueScans = new Set(this.scanPattern.recentScans.slice(-10));
    const duplicateRate = 1 - (uniqueScans.size / Math.min(10, this.scanPattern.recentScans.length));

    if (duplicateRate > 0.5) {
      return {
        isUnusual: true,
        message: 'High number of duplicate scans detected. Please check if you are scanning the correct items.'
      };
    }

    const recentErrors = this.performanceMetrics
      .slice(-10)
      .filter(m => !m.success).length;

    if (recentErrors >= 5) {
      return {
        isUnusual: true,
        message: 'Multiple scan errors detected. Please ensure barcodes are clean and properly positioned.'
      };
    }

    if (this.scanPattern.scanRate > 5) {
      return {
        isUnusual: true,
        message: 'Scanning very quickly. Please slow down to ensure accuracy.'
      };
    }

    return { isUnusual: false, message: '' };
  }

  getFeedbackIntensity(): FeedbackIntensity {
    const errorRate = this.performanceMetrics.length > 0
      ? this.performanceMetrics.filter(m => !m.success).length / this.performanceMetrics.length
      : 0;

    if (errorRate > 0.3) {
      return {
        visual: 'high',
        audio: 'high',
        voice: 'urgent'
      };
    }

    if (errorRate > 0.15) {
      return {
        visual: 'medium',
        audio: 'medium',
        voice: 'urgent'
      };
    }

    return {
      visual: 'low',
      audio: 'low',
      voice: 'normal'
    };
  }

  async getContextualTip(): Promise<string | null> {
    const pattern = this.detectUnusualPattern();
    if (pattern.isUnusual) {
      return pattern.message;
    }

    if (this.scanPattern.idleTime > 60) {
      try {
        const { data: pendingItems } = await supabase
          .from('items')
          .select('count')
          .eq('status', 'pending');

        if (pendingItems && pendingItems.length > 0) {
          return `You've been idle for ${this.scanPattern.idleTime} seconds. There are still items pending scan.`;
        }
      } catch (error) {
        console.error('Error fetching pending items:', error);
      }
    }

    const errorRate = this.performanceMetrics.length > 0
      ? this.performanceMetrics.filter(m => !m.success).length / this.performanceMetrics.length
      : 0;

    if (errorRate > 0.2) {
      return 'Tip: Make sure the barcode is well-lit and the camera is focused before scanning.';
    }

    return null;
  }

  getPerformanceScore(): number {
    if (this.performanceMetrics.length === 0) return 100;

    const successRate = this.performanceMetrics.filter(m => m.success).length / this.performanceMetrics.length;
    const speedScore = Math.min(this.scanPattern.scanRate / 2, 1);

    return Math.round((successRate * 70) + (speedScore * 30));
  }

  shouldShowWarning(): boolean {
    const intensity = this.getFeedbackIntensity();
    return intensity.visual === 'high' || intensity.audio === 'high';
  }

  reset() {
    this.scanPattern = {
      recentScans: [],
      errorCount: 0,
      lastErrorTime: null,
      scanRate: 0,
      idleTime: 0
    };
    this.performanceMetrics = [];
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }
  }

  getScanStats() {
    const totalScans = this.performanceMetrics.length;
    const successfulScans = this.performanceMetrics.filter(m => m.success).length;
    const errorScans = totalScans - successfulScans;
    const accuracy = totalScans > 0 ? (successfulScans / totalScans) * 100 : 100;

    return {
      totalScans,
      successfulScans,
      errorScans,
      accuracy: Math.round(accuracy),
      currentRate: this.scanPattern.scanRate.toFixed(2)
    };
  }
}

export const contextAwareFeedback = new ContextAwareFeedbackService();
