import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface HealthCheck {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'error';
  responseTime: number;
  message?: string;
  metadata?: Record<string, any>;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  const startTime = Date.now();
  const checks: HealthCheck[] = [];

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log('[Health Check] Starting system health check');

    // 1. Database Connection Check
    try {
      const dbStart = Date.now();
      const { error: dbError } = await supabaseClient
        .from('organizations')
        .select('count', { count: 'exact', head: true })
        .limit(1);

      const dbResponseTime = Date.now() - dbStart;

      if (dbError) {
        checks.push({
          name: 'database',
          status: 'error',
          responseTime: dbResponseTime,
          message: dbError.message,
        });
      } else {
        checks.push({
          name: 'database',
          status: dbResponseTime > 1000 ? 'degraded' : 'healthy',
          responseTime: dbResponseTime,
        });
      }
    } catch (err: any) {
      checks.push({
        name: 'database',
        status: 'error',
        responseTime: 0,
        message: err.message,
      });
    }

    // 2. Auth System Check
    try {
      const authStart = Date.now();
      const { data, error: authError } = await supabaseClient.auth.getSession();
      const authResponseTime = Date.now() - authStart;

      if (authError) {
        checks.push({
          name: 'auth',
          status: 'error',
          responseTime: authResponseTime,
          message: authError.message,
        });
      } else {
        checks.push({
          name: 'auth',
          status: authResponseTime > 500 ? 'degraded' : 'healthy',
          responseTime: authResponseTime,
        });
      }
    } catch (err: any) {
      checks.push({
        name: 'auth',
        status: 'error',
        responseTime: 0,
        message: err.message,
      });
    }

    // 3. Storage Check
    try {
      const storageStart = Date.now();
      const { data, error: storageError } = await supabaseClient
        .storage
        .listBuckets();

      const storageResponseTime = Date.now() - storageStart;

      if (storageError) {
        checks.push({
          name: 'storage',
          status: 'error',
          responseTime: storageResponseTime,
          message: storageError.message,
        });
      } else {
        checks.push({
          name: 'storage',
          status: storageResponseTime > 1000 ? 'degraded' : 'healthy',
          responseTime: storageResponseTime,
          metadata: { bucketCount: data?.length || 0 },
        });
      }
    } catch (err: any) {
      checks.push({
        name: 'storage',
        status: 'error',
        responseTime: 0,
        message: err.message,
      });
    }

    // 4. Active Subscriptions Check
    try {
      const subsStart = Date.now();
      const { count, error: subsError } = await supabaseClient
        .from('organization_subscriptions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active');

      const subsResponseTime = Date.now() - subsStart;

      if (subsError) {
        checks.push({
          name: 'subscriptions',
          status: 'error',
          responseTime: subsResponseTime,
          message: subsError.message,
        });
      } else {
        checks.push({
          name: 'subscriptions',
          status: 'healthy',
          responseTime: subsResponseTime,
          metadata: { activeCount: count || 0 },
        });
      }
    } catch (err: any) {
      checks.push({
        name: 'subscriptions',
        status: 'error',
        responseTime: 0,
        message: err.message,
      });
    }

    // 5. Error Rate Check (last hour)
    try {
      const errorStart = Date.now();
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      const { count: errorCount, error: errorCheckError } = await supabaseClient
        .from('error_logs')
        .select('*', { count: 'exact', head: true })
        .eq('severity', 'critical')
        .gte('created_at', oneHourAgo.toISOString());

      const errorResponseTime = Date.now() - errorStart;

      if (errorCheckError) {
        checks.push({
          name: 'error_rate',
          status: 'error',
          responseTime: errorResponseTime,
          message: errorCheckError.message,
        });
      } else {
        const criticalErrors = errorCount || 0;
        checks.push({
          name: 'error_rate',
          status: criticalErrors > 10 ? 'unhealthy' : criticalErrors > 5 ? 'degraded' : 'healthy',
          responseTime: errorResponseTime,
          metadata: { criticalErrorsLastHour: criticalErrors },
        });
      }
    } catch (err: any) {
      checks.push({
        name: 'error_rate',
        status: 'error',
        responseTime: 0,
        message: err.message,
      });
    }

    // 6. Background Jobs Check
    try {
      const jobsStart = Date.now();
      const { count: pendingJobs, error: jobsError } = await supabaseClient
        .from('background_jobs')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')
        .lt('scheduled_at', new Date().toISOString());

      const jobsResponseTime = Date.now() - jobsStart;

      if (jobsError) {
        checks.push({
          name: 'background_jobs',
          status: 'error',
          responseTime: jobsResponseTime,
          message: jobsError.message,
        });
      } else {
        const overdue = pendingJobs || 0;
        checks.push({
          name: 'background_jobs',
          status: overdue > 100 ? 'unhealthy' : overdue > 50 ? 'degraded' : 'healthy',
          responseTime: jobsResponseTime,
          metadata: { overdueJobs: overdue },
        });
      }
    } catch (err: any) {
      checks.push({
        name: 'background_jobs',
        status: 'error',
        responseTime: 0,
        message: err.message,
      });
    }

    // Calculate overall status
    const hasError = checks.some(c => c.status === 'error');
    const hasUnhealthy = checks.some(c => c.status === 'unhealthy');
    const hasDegraded = checks.some(c => c.status === 'degraded');

    const overallStatus = hasError ? 'error' : hasUnhealthy ? 'unhealthy' : hasDegraded ? 'degraded' : 'healthy';
    const totalResponseTime = Date.now() - startTime;

    // Record health check in database
    for (const check of checks) {
      await supabaseClient.rpc('record_health_check', {
        p_check_type: check.name,
        p_status: check.status,
        p_response_time_ms: check.responseTime,
        p_error_message: check.message || null,
        p_metadata: check.metadata || {},
      });
    }

    console.log(`[Health Check] Completed in ${totalResponseTime}ms - Status: ${overallStatus}`);

    return new Response(
      JSON.stringify({
        status: overallStatus,
        checks,
        timestamp: new Date().toISOString(),
        totalResponseTime,
      }),
      {
        status: overallStatus === 'error' || overallStatus === 'unhealthy' ? 503 : 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    console.error("[Health Check] Fatal error:", error);
    return new Response(
      JSON.stringify({
        status: 'error',
        error: error.message || "Health check failed",
        timestamp: new Date().toISOString(),
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
