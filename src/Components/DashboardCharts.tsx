import { useState, useEffect } from 'react'
import {
  Folder,
  CheckCircle2,
  ListChecks,
  Ban,
  ListTodo,
  Activity,
  Maximize2,
  Columns,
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
  YAxis,
} from 'recharts'

export interface ProgressionPoint {
  day?: string
  label?: string
  logged: number
  completed: number
}

export interface ComplianceDistribution {
  total: number
  pending: number
  responded: number
  rejected: number
  appeal?: number
}

interface DashboardChartsProps {
  timeframe?: 'daily' | 'weekly' | 'monthly'
  progressionData?: ProgressionPoint[]
  distribution?: ComplianceDistribution
}

type TooltipEntry = {
  name?: string
  value?: number | string
  color?: string
  dataKey?: string
  payload?: Record<string, any>
}

function GlossyTooltip({
  active,
  payload,
  label,
  valuePrefix = '',
  valueSuffix = '',
}: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string | number
  valuePrefix?: string
  valueSuffix?: string
}) {
  if (!active || !payload?.length) return null

  return (
    <div className="min-w-[160px] rounded-2xl border border-white/15 bg-[#041d2e]/95 px-3.5 py-2.5 text-white shadow-[0_18px_40px_-10px_rgba(2,20,34,0.65)] backdrop-blur-md">
      {label !== undefined && label !== null && String(label) !== '' && (
        <p className="mb-1.5 border-b border-white/10 pb-1 text-[11px] font-bold tracking-wide text-slate-300">
          {String(label)}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const name = String(entry.name || entry.dataKey || '')
          const numericVal = Number(entry.value ?? 0)
          const formatted = valuePrefix
            ? `${valuePrefix}${numericVal.toLocaleString('en-IN')}${valueSuffix}`
            : `${numericVal.toLocaleString('en-IN')}${valueSuffix}`
          return (
            <div key={`${name}-${idx}`} className="flex items-center justify-between gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color || entry.payload?.dotColor || '#10b981' }}
                />
                {name}
              </span>
              <span className="font-bold tabular-nums text-white">{formatted}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function formatCompactRupee(value: number) {
  const num = Number(value) || 0
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(0)}k`
  return `₹${Math.round(num)}`
}

export function DashboardCharts({
  timeframe = 'daily',
  progressionData,
  distribution
}: DashboardChartsProps) {
  const defaultDailyData: ProgressionPoint[] = [
    { label: 'Mon', logged: 0, completed: 0 },
    { label: 'Tue', logged: 0, completed: 0 },
    { label: 'Wed', logged: 0, completed: 0 },
    { label: 'Thu', logged: 0, completed: 0 },
    { label: 'Fri', logged: 0, completed: 0 },
    { label: 'Sat', logged: 0, completed: 0 },
    { label: 'Sun', logged: 0, completed: 0 },
  ]

  const chartData = progressionData && progressionData.length > 0
    ? progressionData.map((d) => ({ ...d, label: d.label || d.day || '' }))
    : defaultDailyData

  const dist = distribution || {
    total: 0,
    pending: 0,
    responded: 0,
    rejected: 0
  }

  const total = Math.max(dist.total, dist.pending + dist.responded + dist.rejected + (dist.appeal || 0), 1)
  const respondedPct = (dist.responded / total) * 100
  const pendingPct = (dist.pending / total) * 100
  const rejectedPct = (dist.rejected / total) * 100
  const appealPct = ((dist.appeal || 0) / total) * 100

  const pieSlices = [
    { name: 'Responded / Verified', value: dist.responded, fill: 'url(#pieRespondedGrad)', dotColor: '#10b981' },
    { name: 'Pending', value: dist.pending, fill: 'url(#piePendingGrad)', dotColor: '#f59e0b' },
    { name: 'Rejected', value: dist.rejected, fill: 'url(#pieRejectedGrad)', dotColor: '#ef4444' },
    ...((dist.appeal || 0) > 0
      ? [{ name: 'Appeals', value: dist.appeal || 0, fill: 'url(#pieAppealGrad)', dotColor: '#8b5cf6' }]
      : []),
  ].filter((slice) => slice.value > 0)

  const hasPieData = pieSlices.length > 0

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
      {/* Chart 1: Appeals & Verification Progression */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] transition-shadow hover:shadow-[0_18px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-indigo-400/10 blur-2xl" />

        <div className="relative z-10 flex flex-wrap justify-between items-center gap-2 mb-5">
          <div>
            <span className="text-sm font-extrabold text-slate-900 tracking-tight block">
              Appeals &amp; Verification Progression
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              Logged cases compared against completed verifications
            </span>
          </div>
          <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-3 py-1 rounded-full uppercase tracking-wider">
            {timeframe.toUpperCase()} METRICS
          </span>
        </div>

        <div className="h-64 relative z-10">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }} barGap={6}>
              <defs>
                <linearGradient id="loggedCasesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#4338ca" />
                </linearGradient>
                <linearGradient id="completedCasesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(99, 102, 241, 0.05)', radius: 8 }}
                content={<GlossyTooltip valueSuffix=" cases" />}
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8, fontWeight: 600 }} iconType="circle" />
              <Bar dataKey="logged" name="Logged Cases" fill="url(#loggedCasesGrad)" radius={[6, 6, 0, 0]} maxBarSize={22} />
              <Bar dataKey="completed" name="Completed Cases" fill="url(#completedCasesGrad)" radius={[6, 6, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Compliance Distribution */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] transition-shadow hover:shadow-[0_18px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-emerald-400/10 blur-2xl" />

        <div className="relative z-10 flex flex-wrap justify-between items-center gap-2 mb-5">
          <div>
            <span className="text-sm font-extrabold text-slate-900 tracking-tight block">
              Compliance Distribution
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              Current verification status breakdown
            </span>
          </div>
          <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full uppercase tracking-wider">
            STATUS BREAKDOWN
          </span>
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Recharts Glossy Donut Chart */}
          <div className="relative h-56 md:col-span-6 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <defs>
                  <linearGradient id="pieRespondedGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                  <linearGradient id="piePendingGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                  <linearGradient id="pieRejectedGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="100%" stopColor="#dc2626" />
                  </linearGradient>
                  <linearGradient id="pieAppealGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#a78bfa" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>
                <Pie
                  data={hasPieData ? pieSlices : [{ name: 'No Cases', value: 1, fill: '#e2e8f0', dotColor: '#cbd5e1' }]}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={hasPieData ? 4 : 0}
                  stroke="#ffffff"
                  strokeWidth={3}
                >
                  {(hasPieData ? pieSlices : [{ name: 'No Cases', value: 1, fill: '#e2e8f0', dotColor: '#cbd5e1' }]).map((slice) => (
                    <Cell key={slice.name} fill={slice.fill} />
                  ))}
                </Pie>
                {hasPieData && <Tooltip content={<GlossyTooltip valueSuffix=" cases" />} />}
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total</span>
              <span className="text-2xl font-extrabold tabular-nums text-slate-900">{dist.total}</span>
              <span className="text-[10px] font-semibold text-emerald-600">{Math.round(respondedPct)}% Verified</span>
            </div>
          </div>

          {/* Donut Legend Pills */}
          <div className="md:col-span-6 flex flex-col gap-2">
            {[
              { label: 'Total Cases', value: dist.total, pct: '100%', color: 'bg-indigo-500' },
              { label: 'Pending', value: dist.pending, pct: `${Math.round(pendingPct)}%`, color: 'bg-amber-500' },
              { label: 'Responded / Verified', value: dist.responded, pct: `${Math.round(respondedPct)}%`, color: 'bg-emerald-500' },
              { label: 'Rejected', value: dist.rejected, pct: `${Math.round(rejectedPct)}%`, color: 'bg-rose-500' },
              ...(dist.appeal ? [{ label: 'Appeals', value: dist.appeal, pct: `${Math.round(appealPct)}%`, color: 'bg-violet-500' }] : []),
            ].map((legend) => (
              <div
                key={legend.label}
                className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 flex justify-between items-center text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${legend.color}`} />
                  <span>{legend.label}</span>
                </div>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="text-slate-900 font-extrabold">{legend.value}</span>
                  <span className="text-[10px] text-slate-400 font-mono">({legend.pct})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export interface TransactionDataPoint {
  label: string
  revenue: number
  count: number
  paid: number
}

interface TransactionTelemetryChartProps {
  timeframe?: 'daily' | 'weekly' | 'monthly'
  records?: any[]
}

function computeTelemetryData(timeframe: 'daily' | 'weekly' | 'monthly', passedRecords?: any[]): TransactionDataPoint[] {
  const records: any[] = passedRecords || []

  if (timeframe === 'daily') {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    const map: Record<string, { revenue: number; count: number; paid: number }> = {}
    days.forEach((d) => { map[d] = { revenue: 0, count: 0, paid: 0 } })

    records.forEach((r) => {
      const d = new Date(r.submittedAt || Date.now())
      const dayIdx = (d.getDay() + 6) % 7
      const dayName = days[dayIdx]
      const amt = r.amount || 1499
      if (map[dayName]) {
        map[dayName].count += r.count ?? 1
        map[dayName].revenue += amt
        if (r.status !== 'Rejected') map[dayName].paid += r.count ?? 1
      }
    })

    return days.map((label) => ({
      label,
      revenue: map[label].revenue,
      count: map[label].count,
      paid: map[label].paid
    }))
  } else if (timeframe === 'weekly') {
    const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4']
    const map: Record<string, { revenue: number; count: number; paid: number }> = {}
    weeks.forEach((w) => { map[w] = { revenue: 0, count: 0, paid: 0 } })

    records.forEach((r) => {
      const d = new Date(r.submittedAt || Date.now())
      const weekIdx = Math.min(Math.floor((d.getDate() - 1) / 7), 3)
      const weekName = weeks[weekIdx]
      const amt = r.amount || 1499
      if (map[weekName]) {
        map[weekName].count += r.count ?? 1
        map[weekName].revenue += amt
        if (r.status !== 'Rejected') map[weekName].paid += r.count ?? 1
      }
    })

    return weeks.map((label) => ({
      label,
      revenue: map[label].revenue,
      count: map[label].count,
      paid: map[label].paid
    }))
  } else {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const map: Record<string, { revenue: number; count: number; paid: number }> = {}
    months.forEach((m) => { map[m] = { revenue: 0, count: 0, paid: 0 } })

    records.forEach((r) => {
      const d = new Date(r.submittedAt || Date.now())
      const mIdx = d.getMonth()
      const mName = months[mIdx]
      const amt = r.amount || 1499
      if (map[mName]) {
        map[mName].count += r.count ?? 1
        map[mName].revenue += amt
        if (r.status !== 'Rejected') map[mName].paid += r.count ?? 1
      }
    })

    return months.map((label) => ({
      label,
      revenue: map[label].revenue,
      count: map[label].count,
      paid: map[label].paid
    }))
  }
}

export function TransactionTelemetryChart({ timeframe = 'daily', records }: TransactionTelemetryChartProps) {
  const [currentData, setCurrentData] = useState<TransactionDataPoint[]>(() => {
    return computeTelemetryData(timeframe, records)
  })

  useEffect(() => {
    setCurrentData(computeTelemetryData(timeframe, records))
  }, [timeframe, records])

  const totalRevenue = currentData.reduce((acc, d) => acc + d.revenue, 0)
  const totalTransactions = currentData.reduce((acc, d) => acc + d.count, 0)
  const avgTicket = Math.round(totalRevenue / Math.max(totalTransactions, 1))

  return (
    <div className="w-full relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-6 sm:p-8 shadow-[0_16px_38px_-16px_rgba(15,23,42,0.14)] mb-8">
      {/* Ambient Accent Glow */}
      <div className="pointer-events-none absolute -top-12 -right-12 w-80 h-80 bg-emerald-400/10 rounded-full blur-3xl" />

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 relative z-10">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-base font-extrabold text-slate-900 tracking-tight">
              Transaction &amp; Revenue Analytics
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-[10px] uppercase tracking-wider border border-emerald-200">
              Executive Telemetry
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Real-time multi-gateway inflows, verification settlement telemetry, and invoicing volume.
          </p>
        </div>

        {/* Quick KPI Badges */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-2 shadow-2xs flex flex-col items-start">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Period Volume</span>
            <span className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
              ₹{totalRevenue.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-2 shadow-2xs flex flex-col items-start">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Orders</span>
            <span className="text-sm font-extrabold text-indigo-600 font-mono tabular-nums">
              {totalTransactions} txns
            </span>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-2 shadow-2xs flex flex-col items-start">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Ticket</span>
            <span className="text-sm font-extrabold text-emerald-600 font-mono tabular-nums">
              ₹{avgTicket.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Legends */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-200/70 text-[11px] font-bold text-slate-500 relative z-10">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-gradient-to-tr from-[#0891b2] to-[#10B981]" />
            <span>Settled Revenue (₹)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            <span>Transaction Count</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 font-mono">
          Gateway: <strong className="text-slate-700">Razorpay Auto-Settlement</strong> (99.8% SLA)
        </div>
      </div>

      {/* Glossy Area Chart */}
      <div className="h-72 relative z-10">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={currentData} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="telemetryRevenueArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.38} />
                <stop offset="55%" stopColor="#0891b2" stopOpacity={0.14} />
                <stop offset="100%" stopColor="#0891b2" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="telemetryRevenueStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0284c7" />
                <stop offset="50%" stopColor="#0d9488" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <filter id="telemetryGlow" x="-10%" y="-20%" width="120%" height="150%">
                <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0d9488" floodOpacity="0.28" />
              </filter>
            </defs>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => formatCompactRupee(Number(value))}
              tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
              width={60}
            />
            <Tooltip
              cursor={{ stroke: '#0d9488', strokeWidth: 1, strokeDasharray: '4 4' }}
              content={<GlossyTooltip valuePrefix="₹" />}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Settled Revenue"
              stroke="url(#telemetryRevenueStroke)"
              strokeWidth={3}
              fill="url(#telemetryRevenueArea)"
              filter="url(#telemetryGlow)"
              activeDot={{ r: 6, fill: '#0d9488', stroke: '#ffffff', strokeWidth: 2.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export interface ContributorCardItem {
  columnName: string
  value: string | number
}

export interface ContributorBarChartProps {
  cards: ContributorCardItem[]
  loading?: boolean
}

const contributorMetricMeta: Record<
  string,
  {
    title: string
    shortLabel: string
    color: string
    gradStart: string
    gradEnd: string
    iconBg: string
    icon: React.ElementType
  }
> = {
  ContributorCount: {
    title: 'Contributor Count',
    shortLabel: 'Contributors',
    color: '#6366F1',
    gradStart: '#818cf8',
    gradEnd: '#4f46e5',
    iconBg: 'bg-indigo-50 text-indigo-600',
    icon: Folder,
  },
  TotalRequest: {
    title: 'Total Requests',
    shortLabel: 'Total Requests',
    color: '#3B82F6',
    gradStart: '#38bdf8',
    gradEnd: '#2563eb',
    iconBg: 'bg-blue-50 text-blue-600',
    icon: ListChecks,
  },
  CompletedRequest: {
    title: 'Completed Requests',
    shortLabel: 'Completed',
    color: '#10B981',
    gradStart: '#34d399',
    gradEnd: '#059669',
    iconBg: 'bg-emerald-50 text-emerald-600',
    icon: CheckCircle2,
  },
  PendingRequest: {
    title: 'Pending Requests',
    shortLabel: 'Pending',
    color: '#F59E0B',
    gradStart: '#fbbf24',
    gradEnd: '#d97706',
    iconBg: 'bg-amber-50 text-amber-600',
    icon: Ban,
  },
  InProgressRequest: {
    title: 'In Progress Requests',
    shortLabel: 'In Progress',
    color: '#EC4899',
    gradStart: '#f472b6',
    gradEnd: '#db2777',
    iconBg: 'bg-pink-50 text-pink-600',
    icon: ListTodo,
  },
}

function getContributorMeta(columnName: string) {
  if (contributorMetricMeta[columnName]) {
    return contributorMetricMeta[columnName]
  }
  const key = Object.keys(contributorMetricMeta).find(
    (k) => k.toLowerCase() === columnName.toLowerCase()
  )
  if (key) return contributorMetricMeta[key]

  const title =
    columnName
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/^./, (str) => str.toUpperCase()) || columnName

  return {
    title,
    shortLabel: title,
    color: '#0D9488',
    gradStart: '#2dd4bf',
    gradEnd: '#0f766e',
    iconBg: 'bg-teal-50 text-teal-600',
    icon: Activity,
  }
}

export function ContributorBarChart({
  cards = [],
  loading = false,
}: ContributorBarChartProps) {
  const [viewMode, setViewMode] = useState<'split' | 'expanded'>('split')

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 animate-pulse">
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 h-80 flex flex-col justify-between shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div className="h-4 bg-slate-200 rounded w-48" />
            <div className="h-4 bg-slate-200 rounded w-24" />
          </div>
          <div className="h-44 flex items-end justify-around gap-4 pb-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-10 bg-slate-200 rounded-t-xl" style={{ height: `${30 + i * 15}%` }} />
                <div className="w-12 h-3 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 h-80 flex flex-col justify-between shadow-sm">
          <div className="h-4 bg-slate-200 rounded w-36 mb-6" />
          <div className="w-40 h-40 rounded-full border-8 border-slate-100 self-center" />
          <div className="h-3 bg-slate-100 rounded w-3/4 self-center mt-4" />
        </div>
      </div>
    )
  }

  const chartItems = cards.map((card) => {
    const rawVal =
      typeof card.value === 'number'
        ? card.value
        : parseInt(String(card.value || '0').replace(/[^0-9.-]+/g, ''), 10)
    const numericVal = isNaN(rawVal) ? 0 : rawVal
    const meta = getContributorMeta(card.columnName)
    return {
      columnName: card.columnName,
      shortLabel: meta.shortLabel,
      numericVal,
      meta,
      gradId: `contribGrad_${card.columnName.replace(/[^a-zA-Z0-9]/g, '')}`,
    }
  })

  if (chartItems.length === 0) {
    return null
  }

  const totalItem = chartItems.find((i) => i.columnName.toLowerCase().includes('total'))
  const completedItem = chartItems.find((i) => i.columnName.toLowerCase().includes('complet'))
  const pendingItem = chartItems.find((i) => i.columnName.toLowerCase().includes('pend'))
  const inProgressItem = chartItems.find(
    (i) => i.columnName.toLowerCase().includes('progress') || i.columnName.toLowerCase().includes('process')
  )
  const contributorCountItem = chartItems.find((i) => i.columnName.toLowerCase().includes('contributor'))

  const completedCount = completedItem?.numericVal || 0
  const pendingCount = pendingItem?.numericVal || 0
  const inProgressCount = inProgressItem?.numericVal || 0
  const totalCount = totalItem
    ? totalItem.numericVal
    : completedCount + pendingCount + inProgressCount

  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const donutTotal = Math.max(totalCount, completedCount + pendingCount + inProgressCount, 1)
  const completedPct = (completedCount / donutTotal) * 100
  const inProgressPct = (inProgressCount / donutTotal) * 100
  const pendingPct = (pendingCount / donutTotal) * 100

  const donutSlices = [
    { name: 'Completed', value: completedCount, fill: 'url(#contribDonutCompleted)', dotColor: '#10b981' },
    { name: 'In Progress', value: inProgressCount, fill: 'url(#contribDonutProgress)', dotColor: '#ec4899' },
    { name: 'Pending', value: pendingCount, fill: 'url(#contribDonutPending)', dotColor: '#f59e0b' },
  ].filter((s) => s.value > 0)

  const hasDonutData = donutSlices.length > 0

  return (
    <div className="w-full mb-8">
      {/* Chart Section Header with View Mode Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 select-none">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-extrabold text-slate-900 tracking-tight uppercase">
              Contributor Performance Telemetry
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-[10px] uppercase tracking-wider border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Card Telemetry
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Real-time request metrics, completion ratio, and workflow volume visualized from your contributor cards.
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-2xl self-start sm:self-auto border border-slate-200/80 shadow-inner">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              viewMode === 'split'
                ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Split View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('expanded')}
            className={`cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              viewMode === 'expanded'
                ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Bar Chart</span>
          </button>
        </div>
      </div>

      {/* Grid container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 1. Glossy Bar Chart Card */}
        <div
          className={`${
            viewMode === 'expanded' ? 'lg:col-span-12' : 'lg:col-span-7'
          } rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-6 sm:p-7 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] transition-all relative overflow-hidden flex flex-col justify-between`}
        >
          <div className="pointer-events-none absolute -top-12 -right-12 w-72 h-72 bg-blue-400/10 rounded-full blur-3xl" />

          {/* Card Top Title & Quick KPI Pills */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <span className="text-[10.5px] font-bold text-slate-400 tracking-wider uppercase block">
                Verification Request Telemetry
              </span>
              <span className="text-base font-extrabold text-slate-900 tracking-tight">
                Contributor Metrics Comparison
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 font-extrabold text-[11px] border border-blue-200">
                Total: <strong className="font-mono">{totalCount}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 font-extrabold text-[11px] border border-emerald-200">
                Completed: <strong className="font-mono">{completedCount}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 font-extrabold text-[11px] border border-indigo-200">
                Resolution: <strong className="font-mono">{completionRate}%</strong>
              </span>
            </div>
          </div>

          <div className="h-72 relative z-10">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartItems} margin={{ top: 12, right: 14, left: -10, bottom: 4 }} barCategoryGap="26%">
                <defs>
                  {chartItems.map((item) => (
                    <linearGradient key={item.gradId} id={item.gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={item.meta.gradStart} />
                      <stop offset="100%" stopColor={item.meta.gradEnd} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 700 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tick={{ fontSize: 10.5, fill: '#64748b', fontWeight: 600 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 23, 42, 0.04)', radius: 8 }}
                  content={<GlossyTooltip valueSuffix=" items" />}
                />
                <Bar dataKey="numericVal" name="Count" radius={[10, 10, 0, 0]} maxBarSize={52}>
                  {chartItems.map((item) => (
                    <Cell key={item.columnName} fill={`url(#${item.gradId})`} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Status Distribution Glossy Donut Card (in Split View mode) */}
        {viewMode === 'split' && (
          <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/50 p-6 sm:p-7 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] transition-all relative overflow-hidden flex flex-col justify-between">
            <div className="pointer-events-none absolute -top-12 -right-12 w-64 h-64 bg-emerald-400/10 rounded-full blur-3xl" />

            <div className="relative z-10 flex justify-between items-center mb-4">
              <div>
                <span className="text-[10.5px] font-bold text-slate-400 tracking-wider uppercase block">
                  Status Compliance
                </span>
                <span className="text-base font-extrabold text-slate-900 tracking-tight">
                  Request Breakdown
                </span>
              </div>
              <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full uppercase tracking-wider border border-emerald-200">
                Resolution Ratio
              </span>
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-around gap-5 my-auto py-2">
              <div className="relative w-48 h-48 flex items-center justify-center shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <defs>
                      <linearGradient id="contribDonutCompleted" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="100%" stopColor="#059669" />
                      </linearGradient>
                      <linearGradient id="contribDonutProgress" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f472b6" />
                        <stop offset="100%" stopColor="#db2777" />
                      </linearGradient>
                      <linearGradient id="contribDonutPending" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" />
                        <stop offset="100%" stopColor="#d97706" />
                      </linearGradient>
                    </defs>
                    <Pie
                      data={hasDonutData ? donutSlices : [{ name: 'No Data', value: 1, fill: '#e2e8f0', dotColor: '#cbd5e1' }]}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={hasDonutData ? 4 : 0}
                      stroke="#ffffff"
                      strokeWidth={3}
                    >
                      {(hasDonutData ? donutSlices : [{ name: 'No Data', value: 1, fill: '#e2e8f0', dotColor: '#cbd5e1' }]).map((slice) => (
                        <Cell key={slice.name} fill={slice.fill} />
                      ))}
                    </Pie>
                    {hasDonutData && <Tooltip content={<GlossyTooltip valueSuffix=" cases" />} />}
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                    {completionRate}%
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Completed
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 w-full max-w-[220px]">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 flex justify-between items-center text-xs font-bold text-slate-700 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>Completed</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-slate-900 font-extrabold">{completedCount}</span>
                    <span className="text-[10px] text-slate-400">({Math.round(completedPct)}%)</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 flex justify-between items-center text-xs font-bold text-slate-700 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                    <span>In Progress</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-slate-900 font-extrabold">{inProgressCount}</span>
                    <span className="text-[10px] text-slate-400">({Math.round(inProgressPct)}%)</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 flex justify-between items-center text-xs font-bold text-slate-700 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>Pending</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-slate-900 font-extrabold">{pendingCount}</span>
                    <span className="text-[10px] text-slate-400">({Math.round(pendingPct)}%)</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-blue-200/70 bg-gradient-to-r from-blue-50 to-indigo-50/60 p-2.5 flex justify-between items-center text-xs font-bold text-blue-900">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    <span>Total Volume</span>
                  </div>
                  <span className="font-extrabold font-mono">{totalCount} cases</span>
                </div>
              </div>
            </div>

            {contributorCountItem && (
              <div className="pt-3 mt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500 font-medium relative z-10">
                <span className="flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5 text-indigo-500" />
                  Assigned Contributors
                </span>
                <span className="font-extrabold text-slate-800 font-mono">
                  {contributorCountItem.numericVal}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export const ContributorDashboardCharts = ContributorBarChart

export default DashboardCharts
