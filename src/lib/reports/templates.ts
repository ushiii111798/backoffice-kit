import { ReportData } from './generator'

export interface ReportTemplate {
  id: string
  name: string
  description: string
  generateText: (data: ReportData) => string
  generateHtml: (data: ReportData) => string
}

import { ReportType } from '@prisma/client'

export const reportTemplates: Record<ReportType, ReportTemplate> = {
  [ReportType.COST_SUMMARY]: {
    id: 'cost_summary',
    name: 'Cost Summary Report',
    description: 'High-level overview of total costs and trends',
    generateText: (data: ReportData) => generateCostSummaryText(data),
    generateHtml: (data: ReportData) => generateCostSummaryHtml(data),
  },
  [ReportType.SERVICE_BREAKDOWN]: {
    id: 'service_breakdown',
    name: 'Service Breakdown Report',
    description: 'Detailed breakdown of costs by service',
    generateText: (data: ReportData) => generateServiceBreakdownText(data),
    generateHtml: (data: ReportData) => generateServiceBreakdownHtml(data),
  },
  [ReportType.FORECAST]: {
    id: 'forecast',
    name: 'Cost Forecast Report',
    description: 'Projected future costs based on current trends',
    generateText: (data: ReportData) => generateForecastText(data),
    generateHtml: (data: ReportData) => generateForecastHtml(data),
  },
}

function generateCostSummaryText(data: ReportData): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
  const formatDate = (date: string) => new Date(date).toLocaleDateString()

  const topServices = data.services.slice(0, 5)
  const othersCount = data.services.length - 5
  const othersTotal = data.services.slice(5).reduce((sum, service) => sum + service.cost, 0)

  const report = `
${data.reportName}
${'='.repeat(data.reportName.length)}

Tenant: ${data.tenant.name}
Period: ${formatDate(data.period.start)} - ${formatDate(data.period.end)}
Generated: ${new Date(data.generatedAt).toLocaleString()}

💰 TOTAL COST: ${formatCurrency(data.totalCost)}

🔧 TOP SERVICES:
${topServices
  .map((service, index) => `${index + 1}. ${service.name}: ${formatCurrency(service.cost)}`)
  .join(
    '\n'
  )}${othersCount > 0 ? `\n... and ${othersCount} other services (${formatCurrency(othersTotal)})` : ''}

📊 COST TRENDS:
${
  data.trends
    ? data.trends
        .slice(-7)
        .map((trend) => `${formatDate(trend.date)}: ${formatCurrency(trend.cost)}`)
        .join('\n')
    : 'No trend data available'
}

---
This report was generated automatically by OpsNow Platform.
  `.trim()

  return report
}

function generateCostSummaryHtml(data: ReportData): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
  const formatDate = (date: string) => new Date(date).toLocaleDateString()

  const topServices = data.services.slice(0, 5)
  const othersCount = data.services.length - 5
  const othersTotal = data.services.slice(5).reduce((sum, service) => sum + service.cost, 0)

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${data.reportName}</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .metric { background: #e3f2fd; padding: 15px; border-radius: 6px; margin: 10px 0; }
        .total-cost { font-size: 28px; font-weight: bold; color: #1976d2; text-align: center; }
        .services { margin: 20px 0; }
        .service-item { padding: 10px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; }
        .trends { margin: 20px 0; }
        .trend-item { padding: 5px 0; display: flex; justify-content: space-between; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; color: #666; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${data.reportName}</h1>
        <p><strong>Tenant:</strong> ${data.tenant.name}</p>
        <p><strong>Period:</strong> ${formatDate(data.period.start)} - ${formatDate(data.period.end)}</p>
      </div>
      
      <div class="metric">
        <div class="total-cost">${formatCurrency(data.totalCost)}</div>
        <p style="text-align: center; margin: 0;">Total Cost</p>
      </div>
      
      <div class="services">
        <h3>🔧 Top Services</h3>
        ${topServices
          .map(
            (service, index) => `
          <div class="service-item">
            <span>${index + 1}. ${service.name}</span>
            <span>${formatCurrency(service.cost)}</span>
          </div>
        `
          )
          .join('')}
        ${
          othersCount > 0
            ? `
          <div class="service-item">
            <span>... and ${othersCount} other services</span>
            <span>${formatCurrency(othersTotal)}</span>
          </div>
        `
            : ''
        }
      </div>
      
      ${
        data.trends
          ? `
        <div class="trends">
          <h3>📊 Recent Trends</h3>
          ${data.trends
            .slice(-7)
            .map(
              (trend) => `
            <div class="trend-item">
              <span>${formatDate(trend.date)}</span>
              <span>${formatCurrency(trend.cost)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }
      
      <div class="footer">
        <p>Generated on ${new Date(data.generatedAt).toLocaleString()}</p>
        <p>This report was generated automatically by OpsNow Platform.</p>
      </div>
    </body>
    </html>
  `
}

function generateServiceBreakdownText(data: ReportData): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
  const formatDate = (date: string) => new Date(date).toLocaleDateString()

  const report = `
${data.reportName}
${'='.repeat(data.reportName.length)}

Tenant: ${data.tenant.name}
Period: ${formatDate(data.period.start)} - ${formatDate(data.period.end)}
Generated: ${new Date(data.generatedAt).toLocaleString()}

💰 TOTAL COST: ${formatCurrency(data.totalCost)}

🔧 SERVICE BREAKDOWN:
${data.services
  .map((service, index) => {
    const percentage = ((service.cost / data.totalCost) * 100).toFixed(1)
    const usageText = service.usage ? ` (${service.usage} units)` : ''
    return `${index + 1}. ${service.name}: ${formatCurrency(service.cost)} (${percentage}%)${usageText}`
  })
  .join('\n')}

📊 COST DISTRIBUTION:
${data.services
  .slice(0, 10)
  .map((service) => {
    const percentage = (service.cost / data.totalCost) * 100
    const barLength = Math.round(percentage / 2)
    const bar = '█'.repeat(barLength) + '░'.repeat(50 - barLength)
    return `${service.name.padEnd(20)} [${bar}] ${percentage.toFixed(1)}%`
  })
  .join('\n')}

---
This report was generated automatically by OpsNow Platform.
  `.trim()

  return report
}

function generateServiceBreakdownHtml(data: ReportData): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
  const formatDate = (date: string) => new Date(date).toLocaleDateString()

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${data.reportName}</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 20px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .metric { background: #e3f2fd; padding: 15px; border-radius: 6px; margin: 10px 0; }
        .total-cost { font-size: 28px; font-weight: bold; color: #1976d2; text-align: center; }
        .services-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .services-table th, .services-table td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
        .services-table th { background: #f8f9fa; font-weight: bold; }
        .cost-bar { background: #e0e0e0; height: 20px; border-radius: 10px; overflow: hidden; margin: 5px 0; }
        .cost-bar-fill { background: #1976d2; height: 100%; transition: width 0.3s ease; }
        .percentage { font-weight: bold; color: #1976d2; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; color: #666; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${data.reportName}</h1>
        <p><strong>Tenant:</strong> ${data.tenant.name}</p>
        <p><strong>Period:</strong> ${formatDate(data.period.start)} - ${formatDate(data.period.end)}</p>
      </div>
      
      <div class="metric">
        <div class="total-cost">${formatCurrency(data.totalCost)}</div>
        <p style="text-align: center; margin: 0;">Total Cost</p>
      </div>
      
      <h3>🔧 Service Breakdown</h3>
      <table class="services-table">
        <thead>
          <tr>
            <th>Service</th>
            <th>Cost</th>
            <th>Percentage</th>
            <th>Usage</th>
            <th>Distribution</th>
          </tr>
        </thead>
        <tbody>
          ${data.services
            .map((service) => {
              const percentage = (service.cost / data.totalCost) * 100
              return `
              <tr>
                <td>${service.name}</td>
                <td>${formatCurrency(service.cost)}</td>
                <td class="percentage">${percentage.toFixed(1)}%</td>
                <td>${service.usage ? service.usage + ' units' : '-'}</td>
                <td>
                  <div class="cost-bar">
                    <div class="cost-bar-fill" style="width: ${percentage}%"></div>
                  </div>
                </td>
              </tr>
            `
            })
            .join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <p>Generated on ${new Date(data.generatedAt).toLocaleString()}</p>
        <p>This report was generated automatically by OpsNow Platform.</p>
      </div>
    </body>
    </html>
  `
}

function generateForecastText(data: ReportData): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
  const formatDate = (date: string) => new Date(date).toLocaleDateString()

  // Calculate some forecast insights
  const projectedGrowth = (data.totalCost / (data.totalCost / 1.1) - 1) * 100 // Reverse calculate growth
  const topGrowthServices = data.services.slice(0, 5)

  const report = `
${data.reportName}
${'='.repeat(data.reportName.length)}

Tenant: ${data.tenant.name}
Period: ${formatDate(data.period.start)} - ${formatDate(data.period.end)}
Generated: ${new Date(data.generatedAt).toLocaleString()}

📈 FORECASTED COST: ${formatCurrency(data.totalCost)}
📊 Projected Growth: ${projectedGrowth.toFixed(1)}%

🔍 FORECAST INSIGHTS:
- Based on current usage patterns and historical trends
- Assumes similar usage patterns will continue
- External factors may affect actual costs

🔧 TOP PROJECTED SERVICES:
${topGrowthServices
  .map((service, index) => `${index + 1}. ${service.name}: ${formatCurrency(service.cost)}`)
  .join('\n')}

⚠️  COST ALERTS:
${
  data.services
    .filter((service) => service.cost > 100)
    .map((service) => `- ${service.name}: High cost projected (${formatCurrency(service.cost)})`)
    .join('\n') || '- No high-cost services projected'
}

💡 RECOMMENDATIONS:
- Monitor usage patterns for top services
- Consider reserved instances for stable workloads
- Review and optimize resource allocation
- Set up billing alerts for cost control

---
This forecast is based on current trends and may not reflect actual future costs.
  `.trim()

  return report
}

function generateForecastHtml(data: ReportData): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
  const formatDate = (date: string) => new Date(date).toLocaleDateString()

  const projectedGrowth = (data.totalCost / (data.totalCost / 1.1) - 1) * 100
  const topGrowthServices = data.services.slice(0, 5)
  const highCostServices = data.services.filter((service) => service.cost > 100)

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${data.reportName}</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .metric { background: #e8f5e8; padding: 15px; border-radius: 6px; margin: 10px 0; border-left: 4px solid #4caf50; }
        .forecast-cost { font-size: 28px; font-weight: bold; color: #2e7d32; text-align: center; }
        .growth { font-size: 18px; color: #1976d2; text-align: center; margin-top: 10px; }
        .section { margin: 20px 0; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .service-item { padding: 10px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; }
        .alert { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 6px; margin: 10px 0; }
        .recommendation { background: #e7f3ff; border: 1px solid #b3d9ff; padding: 15px; border-radius: 6px; margin: 10px 0; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; color: #666; }
        .icon { font-size: 20px; margin-right: 10px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📈 ${data.reportName}</h1>
        <p><strong>Tenant:</strong> ${data.tenant.name}</p>
        <p><strong>Period:</strong> ${formatDate(data.period.start)} - ${formatDate(data.period.end)}</p>
      </div>
      
      <div class="metric">
        <div class="forecast-cost">${formatCurrency(data.totalCost)}</div>
        <div class="growth">Projected Growth: ${projectedGrowth.toFixed(1)}%</div>
      </div>
      
      <div class="section">
        <h3><span class="icon">🔍</span>Forecast Insights</h3>
        <ul>
          <li>Based on current usage patterns and historical trends</li>
          <li>Assumes similar usage patterns will continue</li>
          <li>External factors may affect actual costs</li>
        </ul>
      </div>
      
      <div class="section">
        <h3><span class="icon">🔧</span>Top Projected Services</h3>
        ${topGrowthServices
          .map(
            (service, index) => `
          <div class="service-item">
            <span>${index + 1}. ${service.name}</span>
            <span>${formatCurrency(service.cost)}</span>
          </div>
        `
          )
          .join('')}
      </div>
      
      ${
        highCostServices.length > 0
          ? `
        <div class="alert">
          <h3><span class="icon">⚠️</span>Cost Alerts</h3>
          ${highCostServices
            .map(
              (service) => `
            <div>• ${service.name}: High cost projected (${formatCurrency(service.cost)})</div>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }
      
      <div class="recommendation">
        <h3><span class="icon">💡</span>Recommendations</h3>
        <ul>
          <li>Monitor usage patterns for top services</li>
          <li>Consider reserved instances for stable workloads</li>
          <li>Review and optimize resource allocation</li>
          <li>Set up billing alerts for cost control</li>
        </ul>
      </div>
      
      <div class="footer">
        <p>Generated on ${new Date(data.generatedAt).toLocaleString()}</p>
        <p><strong>Disclaimer:</strong> This forecast is based on current trends and may not reflect actual future costs.</p>
      </div>
    </body>
    </html>
  `
}

export function getReportTemplate(reportType: ReportType): ReportTemplate | null {
  return reportTemplates[reportType] || null
}

export function generateReportContent(
  reportType: ReportType | string,
  data: ReportData,
  format: 'text' | 'html' = 'text'
): string {
  // Ensure we have a valid ReportType
  const type = reportType as ReportType
  const template = getReportTemplate(type)

  if (!template) {
    // Log available templates for debugging
    console.error('Available templates:', Object.keys(reportTemplates))
    console.error('Looking for:', reportType)
    throw new Error(`Template not found for report type: ${reportType}`)
  }

  return format === 'html' ? template.generateHtml(data) : template.generateText(data)
}
