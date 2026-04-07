import React, { useState, useEffect } from 'react';
import { Plus, Save, Trash2, Play, Calendar, Mail, Settings } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';

interface CustomReport {
  id: string;
  name: string;
  description: string;
  query_config: {
    metrics: string[];
    filters: Record<string, any>;
    groupBy?: string;
    orderBy?: string;
  };
  schedule: string | null;
  recipients: string[];
  is_active: boolean;
  created_at: string;
  last_run_at: string | null;
}

const availableMetrics = [
  { id: 'orders_scanned', label: 'Orders Scanned', category: 'Operations' },
  { id: 'items_tracked', label: 'Items Tracked', category: 'Operations' },
  { id: 'boxes_created', label: 'Boxes Created', category: 'Operations' },
  { id: 'revenue', label: 'Revenue', category: 'Financial' },
  { id: 'mrr', label: 'Monthly Recurring Revenue', category: 'Financial' },
  { id: 'active_users', label: 'Active Users', category: 'Team' },
  { id: 'storage_usage', label: 'Storage Usage', category: 'System' },
  { id: 'api_calls', label: 'API Calls', category: 'System' },
];

const scheduleOptions = [
  { value: '', label: 'Manual only' },
  { value: '0 9 * * *', label: 'Daily at 9 AM' },
  { value: '0 9 * * 1', label: 'Weekly on Monday at 9 AM' },
  { value: '0 9 1 * *', label: 'Monthly on 1st at 9 AM' },
  { value: '0 9 1 */3 *', label: 'Quarterly on 1st at 9 AM' },
];

export function CustomReportBuilder() {
  const { user } = useAuth();
  const { currentOrg } = useOrganization();
  const [reports, setReports] = useState<CustomReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingReport, setEditingReport] = useState<CustomReport | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    metrics: [] as string[],
    schedule: '',
    recipients: '',
  });

  useEffect(() => {
    loadReports();
  }, [currentOrg]);

  const loadReports = async () => {
    if (!currentOrg) return;

    try {
      const { data, error } = await supabase
        .from('custom_reports')
        .select('*')
        .eq('org_id', currentOrg.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReports(data || []);
    } catch (error) {
      console.error('Error loading reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !user) return;

    try {
      const reportData = {
        org_id: currentOrg.id,
        name: formData.name,
        description: formData.description,
        query_config: {
          metrics: formData.metrics,
          filters: {},
          groupBy: 'date',
          orderBy: 'date DESC',
        },
        schedule: formData.schedule || null,
        recipients: formData.recipients
          .split(',')
          .map((e) => e.trim())
          .filter((e) => e),
        is_active: true,
        created_by: user.id,
      };

      if (editingReport) {
        const { error } = await supabase
          .from('custom_reports')
          .update(reportData)
          .eq('id', editingReport.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('custom_reports').insert(reportData);

        if (error) throw error;
      }

      setFormData({
        name: '',
        description: '',
        metrics: [],
        schedule: '',
        recipients: '',
      });
      setEditingReport(null);
      setShowBuilder(false);
      await loadReports();
    } catch (error) {
      console.error('Error saving report:', error);
      alert('Failed to save report');
    }
  };

  const deleteReport = async (reportId: string) => {
    if (!confirm('Are you sure you want to delete this report?')) return;

    try {
      const { error } = await supabase
        .from('custom_reports')
        .delete()
        .eq('id', reportId);

      if (error) throw error;
      await loadReports();
    } catch (error) {
      console.error('Error deleting report:', error);
      alert('Failed to delete report');
    }
  };

  const runReport = async (reportId: string) => {
    try {
      const response = await supabase.functions.invoke('run-custom-report', {
        body: { report_id: reportId },
      });

      if (response.error) throw response.error;

      alert('Report generated successfully! Check your email.');
      await loadReports();
    } catch (error) {
      console.error('Error running report:', error);
      alert('Failed to run report');
    }
  };

  const editReport = (report: CustomReport) => {
    setEditingReport(report);
    setFormData({
      name: report.name,
      description: report.description,
      metrics: report.query_config.metrics,
      schedule: report.schedule || '',
      recipients: report.recipients.join(', '),
    });
    setShowBuilder(true);
  };

  const toggleMetric = (metricId: string) => {
    setFormData((prev) => ({
      ...prev,
      metrics: prev.metrics.includes(metricId)
        ? prev.metrics.filter((m) => m !== metricId)
        : [...prev.metrics, metricId],
    }));
  };

  const groupedMetrics = availableMetrics.reduce((acc, metric) => {
    if (!acc[metric.category]) {
      acc[metric.category] = [];
    }
    acc[metric.category].push(metric);
    return acc;
  }, {} as Record<string, typeof availableMetrics>);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Custom Reports</h2>
          <p className="mt-1 text-sm text-gray-600">
            Build and schedule custom reports for your organization
          </p>
        </div>
        <button
          onClick={() => {
            setShowBuilder(true);
            setEditingReport(null);
            setFormData({
              name: '',
              description: '',
              metrics: [],
              schedule: '',
              recipients: '',
            });
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          New Report
        </button>
      </div>

      {showBuilder && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">
              {editingReport ? 'Edit Report' : 'Create New Report'}
            </h3>
            <button
              onClick={() => {
                setShowBuilder(false);
                setEditingReport(null);
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Report Name
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Monthly Operations Summary"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Brief description of what this report tracks"
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Select Metrics
              </label>
              <div className="space-y-4">
                {Object.entries(groupedMetrics).map(([category, metrics]) => (
                  <div key={category}>
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">
                      {category}
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      {metrics.map((metric) => (
                        <label
                          key={metric.id}
                          className="flex items-center gap-2 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={formData.metrics.includes(metric.id)}
                            onChange={() => toggleMetric(metric.id)}
                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                          />
                          <span className="text-sm text-gray-900">{metric.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Schedule
              </label>
              <select
                value={formData.schedule}
                onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {scheduleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Recipients
              </label>
              <input
                type="text"
                value={formData.recipients}
                onChange={(e) =>
                  setFormData({ ...formData, recipients: e.target.value })
                }
                placeholder="email1@example.com, email2@example.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500">
                Separate multiple email addresses with commas
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="w-4 h-4" />
                Save Report
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowBuilder(false);
                  setEditingReport(null);
                }}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {reports.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-12 text-center">
          <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No custom reports yet
          </h3>
          <p className="text-gray-600 mb-6">
            Create your first custom report to track specific metrics
          </p>
          <button
            onClick={() => setShowBuilder(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Create Report
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {reports.map((report) => (
            <div
              key={report.id}
              className="bg-white rounded-lg border border-gray-200 p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    {report.name}
                  </h3>
                  {report.description && (
                    <p className="text-sm text-gray-600">{report.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => runReport(report.id)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Run now"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => editReport(report)}
                    className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteReport(report.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {report.schedule
                      ? scheduleOptions.find((s) => s.value === report.schedule)?.label
                      : 'Manual only'}
                  </span>
                </div>
                {report.recipients.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    <span>{report.recipients.length} recipient(s)</span>
                  </div>
                )}
                {report.last_run_at && (
                  <div className="text-xs">
                    Last run: {new Date(report.last_run_at).toLocaleString()}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {report.query_config.metrics.map((metric) => {
                  const metricInfo = availableMetrics.find((m) => m.id === metric);
                  return (
                    <span
                      key={metric}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                    >
                      {metricInfo?.label || metric}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
