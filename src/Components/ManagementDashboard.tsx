import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  IndianRupee,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Wallet
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import * as XLSX from 'xlsx'
import { axios, API_ENDPOINTS, getAPI_HEADER } from '../endpoint'

type FilterPaymentStatus = 'Paid' | 'Created' | 'Failed'
const PAYMENT_STATUS_OPTIONS: readonly FilterPaymentStatus[] = ['Paid', 'Created', 'Failed']

type PaymentTransaction = {
  TransactionID: number
  CandidateName: string
  Email: string | null
  CompanyName: string | null
  GSTNumber?: string | null
  OrganizationName: string
  Amount: number
  Currency: string
  GSTPercent: number
  GstAmount: number
  ActualAmount: number
  RazorpayOrderID: string
  RazorpayPaymentID: string | null
  Status: string
  CreatedAt: string
  PaidAt: string | null
}

type DailyPayment = {
  TransactionDate: string
  TransactionCount: number
  PaidCount: number
  OtherCount: number
  PaidAmount: number
}

type StatusBreakdown = {
  Status: string
  TransactionCount: number
  TransactionAmount: number
}

type OrganizationBreakdown = {
  Organization: string
  TransactionCount: number
  PaidCount: number
  PaidAmount: number
}

type OrganizationOption = {
  OrganizationID: number
  OrganizationName: string
}

type PayerBreakdown = {
  CompanyName: string
  TransactionCount: number
  PaidCount: number
  PaidAmount: number
}

type CompanyOption = {
  CompanyName: string
}

type DashboardResponse = {
  summary: {
    totalTransactions: number
    paidTransactions: number
    pendingTransactions: number
    failedTransactions: number
    paidAmount: number
    gstAmount: number
    actualAmount: number
  }
  daily: DailyPayment[]
  statusBreakdown: StatusBreakdown[]
  organizations: OrganizationBreakdown[]
  organizationOptions: OrganizationOption[]
  payerBreakdown: PayerBreakdown[]
  companyOptions: CompanyOption[]
  data: PaymentTransaction[]
  pagination: {
    page: number
    pageSize: number
    totalRecords: number
    totalPages: number
  }
}

const PAGE_SIZE = 25

const STATUS_GRADIENT_IDS: Record<string, string> = {
  Paid: 'url(#statusPaidGrad)',
  Created: 'url(#statusPendingGrad)',
  Failed: 'url(#statusFailedGrad)'
}

const STATUS_DOT_COLORS: Record<string, string> = {
  Paid: '#10b981',
  Created: '#f59e0b',
  Failed: '#f43f5e'
}

function localDateString(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatCurrency(value: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2
  }).format(Number(value) || 0)
}

function formatCompactCurrency(value: number) {
  const num = Number(value) || 0
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(0)}k`
  return `₹${Math.round(num)}`
}

function formatDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function getSelectedTenureLabel(fromDate: string, toDate: string) {
  const formatShort = (dateStr: string) => {
    const parsed = new Date(`${dateStr}T00:00:00`)
    return Number.isNaN(parsed.getTime())
      ? dateStr
      : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  if (fromDate && toDate) {
    const start = new Date(`${fromDate}T00:00:00`)
    const end = new Date(`${toDate}T00:00:00`)
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
      return `${formatShort(fromDate)} to ${formatShort(toDate)} (${days} ${days === 1 ? 'Day' : 'Days'})`
    }
    return `${fromDate} to ${toDate}`
  }
  if (fromDate) return `From ${formatShort(fromDate)}`
  if (toDate) return `Up to ${formatShort(toDate)}`
  return 'All Dates'
}

function statusStyle(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === 'paid') {
    return 'bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 ring-emerald-200/90 shadow-2xs'
  }
  if (normalized === 'failed') {
    return 'bg-gradient-to-r from-rose-50 to-red-50 text-rose-700 ring-rose-200/90 shadow-2xs'
  }
  return 'bg-gradient-to-r from-amber-50 to-orange-50 text-amber-700 ring-amber-200/90 shadow-2xs'
}

function statusDotClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === 'paid') return 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.65)]'
  if (normalized === 'failed') return 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.65)]'
  return 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.65)]'
}

type TooltipEntry = {
  name?: string
  value?: number | string
  color?: string
  dataKey?: string
}

function GlossyChartTooltip({
  active,
  payload,
  label,
  isDateLabel = false,
  valueType = 'currency'
}: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string | number
  isDateLabel?: boolean
  valueType?: 'currency' | 'count'
}) {
  if (!active || !payload?.length) return null

  const formattedLabel = isDateLabel && label
    ? (() => {
        const parsed = new Date(String(label))
        return Number.isNaN(parsed.getTime())
          ? String(label)
          : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      })()
    : label !== undefined && label !== null && String(label) !== ''
      ? String(label)
      : null

  return (
    <div className="min-w-[170px] rounded-2xl border border-white/15 bg-[#041d2e]/95 px-3.5 py-2.5 text-white shadow-[0_18px_40px_-10px_rgba(2,20,34,0.65)] backdrop-blur-md">
      {formattedLabel && (
        <p className="mb-1.5 border-b border-white/10 pb-1 text-[11px] font-bold tracking-wide text-slate-300">
          {formattedLabel}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const rawName = String(entry.name || entry.dataKey || '')
          const displayName = rawName === 'Created' ? 'Pending' : rawName
          const numericVal = Number(entry.value ?? 0)
          const formattedVal = valueType === 'currency'
            ? formatCurrency(numericVal)
            : `${numericVal.toLocaleString('en-IN')} txns`

          return (
            <div key={`${displayName}-${idx}`} className="flex items-center justify-between gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color || STATUS_DOT_COLORS[rawName] || '#14b8a6' }}
                />
                {displayName}
              </span>
              <span className="font-bold tabular-nums text-white">{formattedVal}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ManagementDashboard() {
  const today = localDateString(new Date())
  const defaultFrom = new Date()
  defaultFrom.setDate(defaultFrom.getDate() - 29)

  const [fromDate, setFromDate] = useState(localDateString(defaultFrom))
  const [toDate, setToDate] = useState(today)
  const [selectedStatuses, setSelectedStatuses] = useState<FilterPaymentStatus[]>([...PAYMENT_STATUS_OPTIONS])
  const [invoiceStatus, setInvoiceStatus] = useState('All')
  const [search, setSearch] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [organizationId, setOrganizationId] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [page, setPage] = useState(1)
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const requestId = useRef(0)

  const buildFilterPayload = useCallback(
    (targetPage: number, targetPageSize: number) => ({
      fromDate: fromDate || null,
      toDate: toDate || null,
      statuses: selectedStatuses,
      invoiceStatus,
      search,
      companyName: companyName || null,
      organizationId: organizationId || null,
      minAmount: minAmount || null,
      maxAmount: maxAmount || null,
      page: targetPage,
      pageSize: targetPageSize
    }),
    [fromDate, toDate, selectedStatuses, invoiceStatus, search, companyName, organizationId, minAmount, maxAmount]
  )

  const loadDashboard = useCallback(async () => {
    const currentRequestId = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const response = await axios.post(
        API_ENDPOINTS.managementPaymentDashboard,
        buildFilterPayload(page, PAGE_SIZE),
        { headers: getAPI_HEADER() }
      )
      if (currentRequestId !== requestId.current) return
      if (!response.data?.summary || !Array.isArray(response.data.daily) ||
          !Array.isArray(response.data.statusBreakdown) ||
          !Array.isArray(response.data.organizations) ||
          !Array.isArray(response.data.organizationOptions) ||
          !Array.isArray(response.data.payerBreakdown) ||
          !Array.isArray(response.data.companyOptions) ||
          !Array.isArray(response.data.data) || !response.data.pagination) {
        throw new Error('The finance dashboard returned an invalid response.')
      }
      setDashboard(response.data)
      setLastUpdated(new Date())
    } catch (requestError: any) {
      if (currentRequestId !== requestId.current) return
      setError(
        requestError?.response?.data?.message ||
        requestError?.message ||
        'Unable to load finance transactions.'
      )
    } finally {
      if (currentRequestId === requestId.current) setLoading(false)
    }
  }, [buildFilterPayload, page])

  const handleExportToExcel = async () => {
    if (exporting || !selectedStatuses.length) return
    setExporting(true)
    setError('')
    try {
      const exportPageSize = 100
      const firstResponse = await axios.post(
        API_ENDPOINTS.managementPaymentDashboard,
        buildFilterPayload(1, exportPageSize),
        { headers: getAPI_HEADER() }
      )
      const firstPayload: DashboardResponse | undefined = firstResponse.data
      if (!firstPayload || !Array.isArray(firstPayload.data)) {
        throw new Error('Unable to fetch ledger data for export.')
      }

      const allTransactions: PaymentTransaction[] = [...firstPayload.data]
      const totalExportPages = Math.max(1, Number(firstPayload.pagination?.totalPages || 1))

      for (let nextPage = 2; nextPage <= totalExportPages; nextPage += 1) {
        const nextResponse = await axios.post(
          API_ENDPOINTS.managementPaymentDashboard,
          buildFilterPayload(nextPage, exportPageSize),
          { headers: getAPI_HEADER() }
        )
        const nextRows: PaymentTransaction[] = Array.isArray(nextResponse.data?.data)
          ? nextResponse.data.data
          : []
        allTransactions.push(...nextRows)
      }

      const tenureLabel = getSelectedTenureLabel(fromDate, toDate)
      const statusLabel = selectedStatuses.join(', ')
      const exportSummary = firstPayload.summary || dashboard?.summary

      const sheetRows: (string | number)[][] = [
        ['Worktrail Payment Transaction Ledger'],
        ['Selected Tenure', tenureLabel, 'Status Filter', statusLabel],
        ['From Date', fromDate || 'All', 'To Date', toDate || 'All', 'Total Matching Records', allTransactions.length],
        [
          'Paid Amount Total',
          Number(exportSummary?.paidAmount ?? 0),
          'GST Amount Total',
          Number(exportSummary?.gstAmount ?? 0),
          'Actual Amount Total',
          Number(exportSummary?.actualAmount ?? 0)
        ],
        [],
        [
          'Transaction ID',
          'Candidate Name',
          'Email',
          'Company',
          'GST Number',
          'Organization',
          'Selected Tenure',
          'Paid Amount',
          'Currency',
          'GST Percent (%)',
          'GST Amount',
          'Actual Amount',
          'Status',
          'Order ID',
          'Payment ID',
          'Created At',
          'Paid At'
        ],
        ...allTransactions.map((row) => [
          row.TransactionID,
          row.CandidateName || '—',
          row.Email || '—',
          row.CompanyName || '—',
          row.GSTNumber || '—',
          row.OrganizationName || 'Unassigned',
          tenureLabel,
          Number(row.Amount ?? 0),
          row.Currency || 'INR',
          Number(row.GSTPercent ?? 0),
          Number(row.GstAmount ?? 0),
          Number(row.ActualAmount ?? 0),
          row.Status || '—',
          row.RazorpayOrderID || '—',
          row.RazorpayPaymentID || '—',
          formatDate(row.CreatedAt),
          formatDate(row.PaidAt)
        ])
      ]

      const worksheet = XLSX.utils.aoa_to_sheet(sheetRows)
      worksheet['!cols'] = [
        { wch: 16 },
        { wch: 24 },
        { wch: 28 },
        { wch: 22 },
        { wch: 20 },
        { wch: 24 },
        { wch: 32 },
        { wch: 14 },
        { wch: 10 },
        { wch: 15 },
        { wch: 14 },
        { wch: 14 },
        { wch: 12 },
        { wch: 24 },
        { wch: 24 },
        { wch: 22 },
        { wch: 22 }
      ]

      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Transaction_Ledger')
      const safeFrom = fromDate || 'all'
      const safeTo = toDate || 'all'
      XLSX.writeFile(workbook, `payment-ledger-${safeFrom}-to-${safeTo}.xlsx`)
    } catch (exportError: any) {
      setError(
        exportError?.response?.data?.message ||
        exportError?.message ||
        'Unable to export ledger to Excel.'
      )
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
    const refreshTimer = window.setInterval(() => void loadDashboard(), 30_000)
    return () => {
      window.clearInterval(refreshTimer)
      requestId.current += 1
    }
  }, [loadDashboard])

  const summary = dashboard?.summary
  const pagination = dashboard?.pagination
  const averagePaid = summary && summary.paidTransactions > 0
    ? summary.paidAmount / summary.paidTransactions
    : 0
  const dailyData = dashboard?.daily || []
  const totalPaidInBreakdown = dashboard?.statusBreakdown.find((item) => item.Status === 'Paid')?.TransactionCount || 0
  const successRate = summary && summary.totalTransactions > 0
    ? (summary.paidTransactions / summary.totalTransactions) * 100
    : 0
  const topOrganization = dashboard?.organizations[0]
  const topPayer = dashboard?.payerBreakdown.find((payer) => Number(payer.PaidCount) > 0)
  const averageDailyRevenue = dailyData.length
    ? dailyData.reduce((total, item) => total + Number(item.PaidAmount), 0) / dailyData.length
    : 0
  const peakRevenueDay = dailyData.reduce<DailyPayment | null>(
    (peak, item) => !peak || Number(item.PaidAmount) > Number(peak.PaidAmount) ? item : peak,
    null
  )

  const getActivePresetDays = () => {
    if (!fromDate || !toDate || toDate !== today) return null
    for (const days of [7, 30, 90]) {
      const start = new Date()
      start.setDate(start.getDate() - (days - 1))
      if (localDateString(start) === fromDate) return days
    }
    return null
  }
  const activePresetDays = getActivePresetDays()

  const kpiCards = [
    {
      label: 'Total Transactions',
      value: (summary?.totalTransactions ?? 0).toLocaleString('en-IN'),
      subtitle: 'Total payment orders processed',
      icon: Wallet,
      iconClasses: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/25',
      topBar: 'from-sky-500 via-blue-500 to-cyan-400',
      glowBg: 'bg-sky-400/10'
    },
    {
      label: 'Paid Transactions',
      value: (summary?.paidTransactions ?? 0).toLocaleString('en-IN'),
      subtitle: `${successRate.toFixed(1)}% conversion rate`,
      icon: CheckCircle2,
      iconClasses: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
      topBar: 'from-emerald-500 via-teal-500 to-emerald-300',
      glowBg: 'bg-emerald-400/10'
    },
    {
      label: 'Gross Paid Volume',
      value: formatCurrency(summary?.paidAmount ?? 0),
      subtitle: `Average paid ticket ${formatCurrency(averagePaid)}`,
      icon: IndianRupee,
      iconClasses: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-teal-500/25',
      topBar: 'from-teal-500 via-cyan-500 to-emerald-400',
      glowBg: 'bg-teal-400/10'
    },
    {
      label: 'GST Collected',
      value: formatCurrency(summary?.gstAmount ?? 0),
      subtitle: 'Statutory GST extracted from paid amounts',
      icon: IndianRupee,
      iconClasses: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-violet-500/25',
      topBar: 'from-violet-500 via-purple-500 to-fuchsia-400',
      glowBg: 'bg-violet-400/10'
    },
    {
      label: 'Net Actual Revenue',
      value: formatCurrency(summary?.actualAmount ?? 0),
      subtitle: 'Net revenue after GST deduction',
      icon: IndianRupee,
      iconClasses: 'bg-gradient-to-br from-indigo-500 to-blue-700 text-white shadow-indigo-500/25',
      topBar: 'from-indigo-500 via-blue-600 to-sky-400',
      glowBg: 'bg-indigo-400/10'
    },
    {
      label: 'Pending / Failed',
      value: `${summary?.pendingTransactions ?? 0} / ${summary?.failedTransactions ?? 0}`,
      subtitle: 'Awaiting settlement vs failed attempts',
      icon: Clock3,
      iconClasses: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25',
      topBar: 'from-amber-500 via-orange-500 to-rose-400',
      glowBg: 'bg-amber-400/10'
    }
  ]

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-10">
      {/* Executive Glossy Hero Header */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#021523] via-[#063249] to-[#0b616d] p-6 text-white shadow-[0_20px_50px_-15px_rgba(3,31,48,0.45)] ring-1 ring-inset ring-white/15 sm:p-8">
        {/* Ambient Specular Glows */}
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-100 shadow-inner backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <Activity className="h-3.5 w-3.5 text-emerald-300" />
              Executive Finance Intelligence
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Payment Transactions &amp; Revenue
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200/90">
              Real-time gateway telemetry, GST settlement breakdown, and organization revenue analytics. Auto-refreshes every 30 seconds.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-md">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-200/90">
                  Net Period Volume
                </span>
                <span className="text-base font-extrabold tabular-nums text-white">
                  {loading && !dashboard ? '—' : formatCurrency(summary?.paidAmount ?? 0)}
                </span>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-200/90">
                  Last Synced
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-100">
                  {lastUpdated ? lastUpdated.toLocaleTimeString('en-IN') : 'Syncing...'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-gradient-to-b from-white/20 to-white/10 px-5 text-xs font-bold uppercase tracking-wider text-white shadow-lg backdrop-blur-md transition hover:from-white/30 hover:to-white/15 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      {/* Glossy Filter Command Bar */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-6">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-teal-500/40 via-cyan-400/50 to-indigo-500/40" />

        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-50 to-cyan-50 text-teal-700 ring-1 ring-teal-200/70">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-slate-800">Filter Transactions</h2>
              <p className="text-[11px] text-slate-400">Refine metrics, charts, and ledger rows dynamically</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              <CalendarDays className="h-3.5 w-3.5 text-teal-600" />
              Quick range:
            </span>
            {[7, 30, 90].map((days) => {
              const isSelected = activePresetDays === days
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    const start = new Date()
                    start.setDate(start.getDate() - (days - 1))
                    setFromDate(localDateString(start))
                    setToDate(localDateString(new Date()))
                    setPage(1)
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm shadow-teal-700/25'
                      : 'border border-slate-200 bg-slate-50/80 text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  Last {days} days
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 sm:col-span-2 xl:col-span-2">
            Search candidate, email, order or payment ID
            <span className="relative mt-1.5 block">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                maxLength={100}
                placeholder="Type a name, email or gateway reference"
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                className="h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 pl-10 pr-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
              />
            </span>
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            From date
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => {
                setFromDate(event.target.value)
                setPage(1)
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            />
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            To date
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => {
                setToDate(event.target.value)
                setPage(1)
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            />
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Payer company
            <select
              value={companyName}
              onChange={(event) => {
                setCompanyName(event.target.value)
                setOrganizationId('')
                setPage(1)
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            >
              <option value="">All payer companies</option>
              {dashboard?.companyOptions.map((company) => (
                <option key={company.CompanyName} value={company.CompanyName}>
                  {company.CompanyName}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Organization
            <select
              value={organizationId}
              onChange={(event) => {
                setOrganizationId(event.target.value)
                setPage(1)
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            >
              <option value="">All organizations</option>
              {dashboard?.organizationOptions.map((organization) => (
                <option key={organization.OrganizationID} value={organization.OrganizationID}>
                  {organization.OrganizationName}
                </option>
              ))}
            </select>
          </label>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Payment status</span>
            <div className="mt-1.5 flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 shadow-inner">
              {PAYMENT_STATUS_OPTIONS.map((statusOption) => {
                const checked = selectedStatuses.includes(statusOption)
                return (
                  <label
                    key={statusOption}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold normal-case tracking-normal transition ${
                      checked
                        ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-teal-500/40'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setSelectedStatuses((prev) =>
                          prev.includes(statusOption)
                            ? prev.filter((item) => item !== statusOption)
                            : [...prev, statusOption]
                        )
                        setPage(1)
                      }}
                      className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 text-teal-600 accent-teal-600 focus:ring-teal-500"
                    />
                    <span>{statusOption}</span>
                  </label>
                )
              })}
            </div>
          </div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Invoice status
            <select
              value={invoiceStatus}
              onChange={(event) => {
                setInvoiceStatus(event.target.value)
                setPage(1)
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            >
              <option value="All">All invoice statuses</option>
              <option value="Pending">Pending</option>
              <option value="Generated">Generated</option>
              <option value="Downloaded">Downloaded</option>
            </select>
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Minimum amount (₹)
            <input
              type="number"
              min="0"
              step="0.01"
              value={minAmount}
              onChange={(event) => {
                setMinAmount(event.target.value)
                setPage(1)
              }}
              placeholder="No minimum"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            />
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Maximum amount (₹)
            <input
              type="number"
              min="0"
              step="0.01"
              value={maxAmount}
              onChange={(event) => {
                setMaxAmount(event.target.value)
                setPage(1)
              }}
              placeholder="No maximum"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-sm font-medium normal-case tracking-normal text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/10"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setFromDate('')
                setToDate('')
                setSelectedStatuses([...PAYMENT_STATUS_OPTIONS])
                setInvoiceStatus('All')
                setSearch('')
                setCompanyName('')
                setOrganizationId('')
                setMinAmount('')
                setMaxAmount('')
                setPage(1)
              }}
              className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99]"
            >
              Clear all filters
            </button>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void handleExportToExcel()}
              disabled={exporting || !selectedStatuses.length || !(pagination?.totalRecords ?? 0)}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#064e5b] to-[#0d9488] px-4 text-xs font-bold text-white shadow-md shadow-teal-900/15 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowDownToLine className="h-4 w-4" />
              )}
              {exporting ? 'Exporting...' : 'Export to Excel'}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200/90 bg-gradient-to-r from-rose-50 to-white p-4 text-sm text-rose-800 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="cursor-pointer rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-700 shadow-2xs transition hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* 6 Glossy KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/70 p-5 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.1)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/80 hover:shadow-[0_18px_36px_-14px_rgba(15,23,42,0.16)]"
            >
              <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.topBar}`} />
              <div className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition-opacity group-hover:opacity-100 ${card.glowBg}`} />

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
                  <p className="mt-2 truncate text-2xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-[26px]">
                    {loading && !dashboard ? '—' : card.value}
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">{card.subtitle}</p>
                </div>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-md ring-1 ring-inset ring-white/30 ${card.iconClasses}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </article>
          )
        })}
      </section>

      {/* 4 Executive Insight Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="relative overflow-hidden rounded-3xl border border-teal-200/70 bg-gradient-to-br from-teal-50/90 via-white to-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800">Payment Success Rate</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{successRate.toFixed(1)}%</p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-teal-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, successRate))}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {summary?.paidTransactions ?? 0} successful payments from {summary?.totalTransactions ?? 0} matching transactions.
          </p>
        </article>

        <article className="relative overflow-hidden rounded-3xl border border-sky-200/70 bg-gradient-to-br from-sky-50/90 via-white to-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800">Average Daily Revenue</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{formatCurrency(averageDailyRevenue)}</p>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {peakRevenueDay
              ? `Peak day: ${new Date(peakRevenueDay.TransactionDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })} (${formatCurrency(Number(peakRevenueDay.PaidAmount))}).`
              : 'No paid transactions in this filtered period.'}
          </p>
        </article>

        <article className="relative overflow-hidden rounded-3xl border border-violet-200/70 bg-gradient-to-br from-violet-50/90 via-white to-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-800">Leading Contributor</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Award className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 truncate text-xl font-extrabold text-slate-900" title={topOrganization?.Organization}>
            {topOrganization ? topOrganization.Organization : '—'}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {topOrganization
              ? `${formatCurrency(Number(topOrganization.PaidAmount))} collected across ${topOrganization.TransactionCount} transactions.`
              : 'No organization transaction data for these filters.'}
          </p>
        </article>

        <article className="relative overflow-hidden rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-white to-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Leading Client</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Building2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 truncate text-xl font-extrabold text-slate-900" title={topPayer?.CompanyName}>
            {topPayer?.CompanyName || '—'}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {topPayer
              ? `${formatCurrency(Number(topPayer.PaidAmount))} paid across ${topPayer.PaidCount} transactions.`
              : 'No mapped company payments match these filters.'}
          </p>
        </article>
      </section>

      {/* Row 1 Glossy Charts */}
      <section className="grid gap-5 xl:grid-cols-2">
        <article className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-teal-400/10 blur-2xl" />
          <div className="relative z-10 mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900">Paid Revenue Trend</h2>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  Daily Inflow
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Settled daily payment curve for the selected filters</p>
            </div>
            {peakRevenueDay && (
              <div className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 text-right shadow-2xs">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">Peak Day</span>
                <span className="text-xs font-extrabold tabular-nums text-teal-700">
                  {formatCurrency(Number(peakRevenueDay.PaidAmount))}
                </span>
              </div>
            )}
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyData} margin={{ top: 10, right: 14, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="managementRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.42} />
                    <stop offset="55%" stopColor="#0d9488" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#0d9488" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="managementRevenueStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0891b2" />
                    <stop offset="50%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                  <filter id="tealGlow" x="-10%" y="-20%" width="120%" height="150%">
                    <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0d9488" floodOpacity="0.28" />
                  </filter>
                </defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="TransactionDate"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  tickFormatter={(value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => formatCompactCurrency(Number(value))}
                  tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
                  width={62}
                />
                <Tooltip
                  cursor={{ stroke: '#0d9488', strokeWidth: 1, strokeDasharray: '4 4' }}
                  content={<GlossyChartTooltip isDateLabel valueType="currency" />}
                />
                <Area
                  type="monotone"
                  dataKey="PaidAmount"
                  name="Paid amount"
                  stroke="url(#managementRevenueStroke)"
                  strokeWidth={3}
                  fill="url(#managementRevenueFill)"
                  filter="url(#tealGlow)"
                  activeDot={{ r: 6, fill: '#0d9488', stroke: '#ffffff', strokeWidth: 2.5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-4 rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-50/90 to-emerald-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-teal-950">
            <strong className="font-bold">Analysis:</strong> {formatCurrency(averageDailyRevenue)} average paid revenue per active transaction day.
            {peakRevenueDay
              ? ` Highest revenue was ${formatCurrency(Number(peakRevenueDay.PaidAmount))} on ${new Date(peakRevenueDay.TransactionDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}.`
              : ' No paid revenue was recorded for this selection.'}
          </p>
        </article>

        <article className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-sky-400/10 blur-2xl" />
          <div className="relative z-10 mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900">Transaction Activity</h2>
                <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Daily Volume
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Paid compared with pending/failed transactions per day</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 text-right shadow-2xs">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">Success Ratio</span>
              <span className="text-xs font-extrabold tabular-nums text-emerald-700">{successRate.toFixed(1)}%</span>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 10, right: 14, left: 0, bottom: 0 }} barCategoryGap="24%">
                <defs>
                  <linearGradient id="paidBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                  <linearGradient id="otherBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="TransactionDate"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  tickFormatter={(value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 23, 42, 0.04)', radius: 8 }}
                  content={<GlossyChartTooltip isDateLabel valueType="count" />}
                />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8, fontWeight: 600 }} iconType="circle" />
                <Bar dataKey="PaidCount" name="Paid" stackId="transactions" fill="url(#paidBarGrad)" radius={[0, 0, 4, 4]} />
                <Bar dataKey="OtherCount" name="Other statuses" stackId="transactions" fill="url(#otherBarGrad)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-4 rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50/90 to-indigo-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-sky-950">
            <strong className="font-bold">Analysis:</strong> {summary?.totalTransactions ?? 0} transactions match the filters;
            {' '}{successRate.toFixed(1)}% are paid, with {summary?.pendingTransactions ?? 0} pending and {summary?.failedTransactions ?? 0} failed.
          </p>
        </article>
      </section>

      {/* Row 2 Glossy Charts */}
      <section className="grid gap-5 xl:grid-cols-2">
        <article className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-amber-400/10 blur-2xl" />
          <div className="relative z-10 mb-4 flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900">Payment Status Mix</h2>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Outcome Split
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Transaction count and volume share by payment outcome</p>
            </div>
          </div>

          {dashboard?.statusBreakdown.length ? (
            <>
              <div className="grid items-center gap-4 md:grid-cols-12">
                <div className="relative h-64 md:col-span-7">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <defs>
                        <linearGradient id="statusPaidGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                        <linearGradient id="statusPendingGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#fbbf24" />
                          <stop offset="100%" stopColor="#d97706" />
                        </linearGradient>
                        <linearGradient id="statusFailedGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#fb7185" />
                          <stop offset="100%" stopColor="#e11d48" />
                        </linearGradient>
                      </defs>
                      <Pie
                        data={dashboard.statusBreakdown}
                        dataKey="TransactionCount"
                        nameKey="Status"
                        innerRadius={64}
                        outerRadius={96}
                        paddingAngle={4}
                        stroke="#ffffff"
                        strokeWidth={3}
                      >
                        {dashboard.statusBreakdown.map((item) => (
                          <Cell
                            key={item.Status}
                            fill={STATUS_GRADIENT_IDS[item.Status] || '#64748b'}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<GlossyChartTooltip valueType="count" />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total</span>
                    <span className="text-2xl font-extrabold tabular-nums text-slate-900">
                      {(summary?.totalTransactions ?? 0).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-600">{successRate.toFixed(0)}% Paid</span>
                  </div>
                </div>

                <div className="space-y-2.5 md:col-span-5">
                  {dashboard.statusBreakdown.map((item) => {
                    const count = Number(item.TransactionCount || 0)
                    const totalTxns = Math.max(summary?.totalTransactions ?? 0, 1)
                    const share = ((count / totalTxns) * 100).toFixed(1)
                    const label = item.Status === 'Created' ? 'Pending' : item.Status
                    return (
                      <div
                        key={item.Status}
                        className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-bold text-slate-800">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: STATUS_DOT_COLORS[item.Status] || '#64748b' }}
                            />
                            {label}
                          </span>
                          <span className="font-extrabold tabular-nums text-slate-900">
                            {count.toLocaleString('en-IN')}{' '}
                            <span className="text-[10px] font-semibold text-slate-400">({share}%)</span>
                          </span>
                        </div>
                        <div className="mt-1 text-right text-[11px] font-semibold tabular-nums text-slate-500">
                          {formatCurrency(Number(item.TransactionAmount || 0))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              <p className="mt-4 rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50/90 to-orange-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                <strong className="font-bold">Analysis:</strong> {successRate.toFixed(1)}% of filtered payments succeeded;
                {' '}{totalPaidInBreakdown} payments succeeded, while {summary?.failedTransactions ?? 0} failed transactions represent the current failure workload.
              </p>
            </>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">No status data for these filters.</div>
          )}
        </article>

        <article className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-indigo-400/10 blur-2xl" />
          <div className="relative z-10 mb-4 flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900">Revenue by Organization</h2>
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  Top 8
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Top eight organizations ranked by paid amount for active Client and InternalClient payers</p>
            </div>
          </div>

          {dashboard?.organizations.length ? (
            <>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dashboard.organizations}
                    layout="vertical"
                    margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
                    barSize={16}
                  >
                    <defs>
                      <linearGradient id="orgRevenueGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#6366f1" />
                        <stop offset="60%" stopColor="#3b82f6" />
                        <stop offset="100%" stopColor="#06b6d4" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" horizontal={false} />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => formatCompactCurrency(Number(value))}
                      tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="Organization"
                      axisLine={false}
                      tickLine={false}
                      width={112}
                      tick={{ fontSize: 10.5, fill: '#334155', fontWeight: 700 }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                      content={<GlossyChartTooltip valueType="currency" />}
                    />
                    <Bar
                      dataKey="PaidAmount"
                      name="Paid revenue"
                      fill="url(#orgRevenueGrad)"
                      radius={[0, 8, 8, 0]}
                      background={{ fill: '#f1f5f9', radius: 8 }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-4 rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50/90 to-indigo-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-violet-950">
                <strong className="font-bold">Analysis:</strong> {topOrganization
                  ? `Organization ${topOrganization.Organization} leads with ${formatCurrency(Number(topOrganization.PaidAmount))} from ${topOrganization.PaidCount} paid transactions.`
                  : 'No paid revenue by organization in this selection.'}
              </p>
            </>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">No organization data for these filters.</div>
          )}
        </article>
      </section>

      {/* Glossy Payment Transaction Ledger */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_14px_34px_-16px_rgba(15,23,42,0.12)]">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 p-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-extrabold tracking-tight text-slate-900">Payment Transaction Ledger</h2>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600 shadow-2xs">
                {(pagination?.totalRecords ?? 0).toLocaleString('en-IN')} records
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {formatCurrency(summary?.paidAmount ?? 0)} settled across the current filter selection
            </p>
          </div>
          {loading && (
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Updating ledger...
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-slate-50/90 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-extrabold">Transaction</th>
                <th className="px-5 py-3.5 font-extrabold">Candidate &amp; Client</th>
                <th className="px-5 py-3.5 font-extrabold">Organization</th>
                <th className="px-5 py-3.5 font-extrabold">Paid Amount</th>
                <th className="px-5 py-3.5 font-extrabold">GST Amount</th>
                <th className="px-5 py-3.5 font-extrabold">Actual Amount</th>
                <th className="px-5 py-3.5 font-extrabold">Status</th>
                <th className="px-5 py-3.5 font-extrabold">Created</th>
                <th className="px-5 py-3.5 font-extrabold">Paid At</th>
                <th className="px-5 py-3.5 font-extrabold">Gateway Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dashboard?.data.map((transaction) => (
                <tr key={transaction.TransactionID} className="transition-colors hover:bg-teal-50/30">
                  <td className="px-5 py-4 font-extrabold tabular-nums text-slate-700">#{transaction.TransactionID}</td>
                  <td className="px-5 py-4">
                    <div className="font-bold text-slate-900">{transaction.CandidateName}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{transaction.Email || '—'}</div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-400">Company: {transaction.CompanyName || '—'}</div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {transaction.OrganizationName || 'Unassigned'}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-extrabold tabular-nums text-slate-900">
                    {formatCurrency(transaction.Amount, transaction.Currency || 'INR')}
                  </td>
                  <td className="px-5 py-4 font-medium tabular-nums text-slate-600">
                    {formatCurrency(transaction.GstAmount, transaction.Currency || 'INR')}
                  </td>
                  <td className="px-5 py-4 font-bold tabular-nums text-teal-700">
                    {formatCurrency(transaction.ActualAmount, transaction.Currency || 'INR')}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${statusStyle(transaction.Status)}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass(transaction.Status)}`} />
                      {transaction.Status === 'Created' ? 'Pending' : transaction.Status}
                    </span>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap text-slate-600">{formatDate(transaction.CreatedAt)}</td>
                  <td className="px-5 py-4 whitespace-nowrap text-slate-600">{formatDate(transaction.PaidAt)}</td>
                  <td className="px-5 py-4">
                    <div
                      className="max-w-[210px] truncate rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 font-mono text-[10px] text-slate-600"
                      title={transaction.RazorpayPaymentID || transaction.RazorpayOrderID}
                    >
                      {transaction.RazorpayPaymentID || transaction.RazorpayOrderID}
                    </div>
                  </td>
                </tr>
              ))}
              {!dashboard?.data.length && !loading && (
                <tr>
                  <td colSpan={10} className="px-5 py-14 text-center text-sm font-medium text-slate-500">
                    No transactions match the selected date and status filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-col justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:flex-row sm:items-center">
          <span className="text-xs font-medium text-slate-500">
            Showing {pagination?.totalRecords ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, pagination?.totalRecords ?? 0)} of {pagination?.totalRecords ?? 0}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || loading}
              className="h-9 cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 text-xs font-bold tabular-nums text-slate-600">
              Page {page} of {Math.max(pagination?.totalPages ?? 0, 1)}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={loading || page >= (pagination?.totalPages ?? 0)}
              className="h-9 cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}

export default ManagementDashboard
