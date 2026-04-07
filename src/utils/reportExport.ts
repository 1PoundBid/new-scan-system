/*
 * Report Export Utilities
 * Functions for exporting data to CSV and PDF formats
 */

export function exportToCSV(data: any[], filename: string) {
  if (!data || data.length === 0) {
    alert('No data to export');
    return;
  }

  // Get headers from first object
  const headers = Object.keys(data[0]);

  // Create CSV content
  const csvContent = [
    headers.join(','), // Header row
    ...data.map(row =>
      headers.map(header => {
        const value = row[header];
        // Handle values that might contain commas, quotes, or newlines
        if (value === null || value === undefined) {
          return '';
        }
        const stringValue = String(value);
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      }).join(',')
    )
  ].join('\n');

  // Create blob and download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportAnalyticsToCSV(data: {
  revenue?: any[];
  churn?: any[];
  usage?: any[];
  summary?: any;
}) {
  const timestamp = new Date().toISOString().split('T')[0];

  if (data.revenue && data.revenue.length > 0) {
    exportToCSV(data.revenue, `revenue-metrics-${timestamp}`);
  }

  if (data.churn && data.churn.length > 0) {
    exportToCSV(data.churn, `churn-analysis-${timestamp}`);
  }

  if (data.usage && data.usage.length > 0) {
    exportToCSV(data.usage, `usage-trends-${timestamp}`);
  }

  if (data.summary) {
    exportToCSV([data.summary], `summary-${timestamp}`);
  }
}

export function prepareReportData(type: string, data: any) {
  const timestamp = new Date().toISOString();

  switch (type) {
    case 'revenue':
      return data.map((item: any) => ({
        Period: `${item.period_start} to ${item.period_end}`,
        'MRR ($)': item.mrr.toFixed(2),
        'ARR ($)': item.arr.toFixed(2),
        'Total Customers': item.total_customers,
        'New Customers': item.new_customers,
        'Churned Customers': item.churned_customers,
      }));

    case 'churn':
      return data.map((item: any) => ({
        Month: item.month,
        'Total Churned': item.total_churned,
        'Churn Rate (%)': item.churn_rate.toFixed(2),
        'Avg Lifetime (days)': item.avg_lifetime_days,
        'Avg Revenue ($)': item.avg_revenue.toFixed(2),
      }));

    case 'usage':
      return data.map((item: any) => ({
        Date: item.date,
        Metric: item.metric_name,
        Value: item.value,
      }));

    case 'operations':
      return [{
        'Report Date': timestamp,
        'Total Orders': data.totalOrders,
        'Total Items': data.totalItems,
        'Packing Efficiency (%)': data.packingEfficiency,
        'Average Items per Order': data.averageItemsPerOrder,
        'Damaged Items': data.damagedItems,
        'Missing Items': data.missingItems,
        'Today Scans': data.todayScans,
      }];

    default:
      return data;
  }
}

export function generatePDFReport(data: any, reportType: string) {
  // Note: For production, you'd want to use a proper PDF library like jsPDF
  // or generate PDFs on the backend. This is a simplified approach.

  const htmlContent = generateHTMLReport(data, reportType);

  // Open print dialog for PDF creation
  const printWindow = window.open('', '', 'width=800,height=600');
  if (printWindow) {
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  }
}

function generateHTMLReport(data: any, reportType: string): string {
  const timestamp = new Date().toLocaleString();

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${reportType} Report - ${timestamp}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 40px;
          color: #333;
        }
        h1 {
          color: #1a1a1a;
          border-bottom: 3px solid #4f46e5;
          padding-bottom: 10px;
        }
        h2 {
          color: #4f46e5;
          margin-top: 30px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
        }
        th {
          background-color: #4f46e5;
          color: white;
          padding: 12px;
          text-align: left;
          font-weight: 600;
        }
        td {
          padding: 10px 12px;
          border-bottom: 1px solid #e5e7eb;
        }
        tr:hover {
          background-color: #f9fafb;
        }
        .summary-box {
          background-color: #f3f4f6;
          padding: 20px;
          border-radius: 8px;
          margin: 20px 0;
        }
        .metric {
          margin: 10px 0;
          font-size: 14px;
        }
        .metric-label {
          font-weight: 600;
          color: #6b7280;
        }
        .metric-value {
          color: #1a1a1a;
          font-size: 18px;
        }
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 2px solid #e5e7eb;
          text-align: center;
          color: #6b7280;
          font-size: 12px;
        }
        @media print {
          body {
            padding: 20px;
          }
          .no-print {
            display: none;
          }
        }
      </style>
    </head>
    <body>
      <h1>${reportType} Report</h1>
      <p><strong>Generated:</strong> ${timestamp}</p>
      ${formatReportData(data, reportType)}
      <div class="footer">
        <p>Whatnot Scanner - Analytics Report</p>
        <p>This report is confidential and intended for internal use only.</p>
      </div>
    </body>
    </html>
  `;
}

function formatReportData(data: any, reportType: string): string {
  switch (reportType) {
    case 'Revenue Analytics':
      return `
        <h2>Revenue Metrics</h2>
        <table>
          <thead>
            <tr>
              <th>Period</th>
              <th>MRR</th>
              <th>ARR</th>
              <th>Total Customers</th>
              <th>New Customers</th>
              <th>Churned</th>
            </tr>
          </thead>
          <tbody>
            ${data.revenue?.map((item: any) => `
              <tr>
                <td>${item.period_start} to ${item.period_end}</td>
                <td>$${item.mrr.toFixed(2)}</td>
                <td>$${item.arr.toFixed(2)}</td>
                <td>${item.total_customers}</td>
                <td>${item.new_customers}</td>
                <td>${item.churned_customers}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

    case 'Churn Analysis':
      return `
        <h2>Churn Metrics</h2>
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th>Total Churned</th>
              <th>Churn Rate</th>
              <th>Avg Lifetime</th>
              <th>Avg Revenue</th>
            </tr>
          </thead>
          <tbody>
            ${data.churn?.map((item: any) => `
              <tr>
                <td>${item.month}</td>
                <td>${item.total_churned}</td>
                <td>${item.churn_rate.toFixed(2)}%</td>
                <td>${item.avg_lifetime_days} days</td>
                <td>$${item.avg_revenue.toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

    case 'Operations Summary':
      return `
        <div class="summary-box">
          <div class="metric">
            <span class="metric-label">Total Orders:</span>
            <span class="metric-value">${data.totalOrders}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Total Items:</span>
            <span class="metric-value">${data.totalItems}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Packing Efficiency:</span>
            <span class="metric-value">${data.packingEfficiency}%</span>
          </div>
          <div class="metric">
            <span class="metric-label">Today's Scans:</span>
            <span class="metric-value">${data.todayScans}</span>
          </div>
        </div>
      `;

    default:
      return '<p>No data available</p>';
  }
}
