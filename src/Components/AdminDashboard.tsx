import { useEffect, useState } from 'react'
import { Activity, CalendarDays, RefreshCw } from 'lucide-react'
import { useAuth } from '../useAuth'
import DashboardCards, { type DashboardStats } from '../Components/DashboardCards'
import DashboardCharts, { TransactionTelemetryChart, type ProgressionPoint } from '../Components/DashboardCharts'
import { API_ENDPOINTS, axios, getAPI_HEADER } from '../endpoint'

type AdminAPIStat = {
  ColumnName: string
  Value: string
}

type PaymentAdminRecord = {
  PaymentDate: string
  TotalTransactions: number
  TotalAmount: number
}

type AdminRequestProgression = {
  CaseDate: string
  CompletedCases: number
  LoggedCases: number
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

function getDefaultDateRange(timeframe: 'daily' | 'weekly' | 'monthly') {
  const today = new Date()
  const toDate = formatDate(today)
  const from = new Date(today)
  let fromDate
  if (timeframe === 'daily' || timeframe === 'weekly') {
    from.setDate(today.getDate() - 6)
    fromDate = formatDate(from)
  } else {
    from.setMonth(today.getMonth() - 1)
    fromDate = formatDate(from)
  }
  return { fromDate, toDate }
}

function AdminDashboard() {
  const { user } = useAuth()
  const userTypeNorm = (user?.Usertype || '').toLowerCase().trim().replace(/[\s_-]+/g, '')
  const hasSuperAdminAccess = userTypeNorm === 'superadmin' || userTypeNorm === 'management'

  const [superAdminStats, setSuperAdminStats] = useState<DashboardStats | null>(null)
  const [superAdminStatsLoading, setSuperAdminStatsLoading] = useState(false)
  const [superAdminStatsError, setSuperAdminStatsError] = useState<string | null>(null)
  const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [refreshTick, setRefreshTick] = useState(0)

  // Payment data for TransactionTelemetryChart
  const [allRecords, setAllRecords] = useState<any[]>([])
  const [paymentDataLoading, setPaymentDataLoading] = useState(false)
  const [paymentDataError, setPaymentDataError] = useState<string | null>(null)

  // Appeals/Verification progression chart data
  const [progressionData, setProgressionData] = useState<ProgressionPoint[]>([])
  const [progressionLoading, setProgressionLoading] = useState(false)
  const [progressionError, setProgressionError] = useState<string | null>(null)

  // Date range state for analytics chart (used for both progression and transactions)
  const [dateRange, setDateRange] = useState<{ fromDate: string; toDate: string }>(
    getDefaultDateRange('daily')
  )

  useEffect(() => {
    setDateRange(getDefaultDateRange(timeframe))
  }, [timeframe])

  useEffect(() => {
    let ignore = false
    if (hasSuperAdminAccess) {
      setSuperAdminStatsLoading(true)
      setSuperAdminStatsError(null)
      axios.get(API_ENDPOINTS.AdminDash, {
        headers: getAPI_HEADER()
      })
        .then((res) => {
          if (ignore) return
          if (res?.data?.data && Array.isArray(res.data.data)) {
            const getVal = (name: string) => {
              const found = res.data.data.find((stat: AdminAPIStat) => stat.ColumnName === name)
              return found ? parseInt(found.Value, 10) || 0 : 0
            }
            setSuperAdminStats({
              totalCases: getVal('TotalCases'),
              casePending: getVal('CasePending'),
              caseResponded: getVal('CaseResponded'),
              caseRejected: getVal('CaseRejected'),
              requestsPending: getVal('RequestsPending'),
              requestsResponded: getVal('RequestsResponded')
            })
          } else {
            setSuperAdminStatsError('Invalid stats data received.')
          }
        })
        .catch(() => {
          setSuperAdminStatsError('Failed to load superadmin dashboard stats.')
        })
        .finally(() => {
          if (!ignore) setSuperAdminStatsLoading(false)
        })
    }
    return () => { ignore = true }
  }, [hasSuperAdminAccess, refreshTick])

  useEffect(() => {
    let ignore = false
    if (hasSuperAdminAccess) {
      setPaymentDataLoading(true)
      setPaymentDataError(null)
      const { fromDate, toDate } = dateRange
      axios.post(
        API_ENDPOINTS.PaymentAdminData,
        { fromDate, toDate },
        { headers: getAPI_HEADER() }
      )
        .then((res) => {
          if (ignore) return
          if (res?.data?.data && Array.isArray(res.data.data)) {
            const formatted = res.data.data.map((item: PaymentAdminRecord) => ({
              submittedAt: item.PaymentDate,
              amount: item.TotalAmount ?? 0,
              status: 'Paid',
              count: item.TotalTransactions ?? 0
            }))
            setAllRecords(formatted)
          } else {
            setPaymentDataError('Invalid payment telemetry data.')
            setAllRecords([])
          }
        })
        .catch(() => {
          setPaymentDataError('Failed to load payment telemetry data.')
          setAllRecords([])
        })
        .finally(() => {
          if (!ignore) setPaymentDataLoading(false)
        })
    }
    return () => { ignore = true }
  }, [hasSuperAdminAccess, dateRange, refreshTick])

  useEffect(() => {
    let ignore = false
    if (hasSuperAdminAccess) {
      setProgressionLoading(true)
      setProgressionError(null)
      const { fromDate, toDate } = dateRange
      axios.post(
        API_ENDPOINTS.AdminRequestProgress,
        { fromDate, toDate },
        { headers: getAPI_HEADER() }
      ).then((res) => {
        if (ignore) return
        if (res?.data?.data && Array.isArray(res.data.data)) {
          const points: ProgressionPoint[] = res.data.data.map((item: AdminRequestProgression) => ({
            day: item.CaseDate ? item.CaseDate.slice(0, 10) : undefined,
            label: item.CaseDate ? item.CaseDate.slice(5, 10) : undefined,
            logged: item.LoggedCases ?? 0,
            completed: item.CompletedCases ?? 0
          }))
          setProgressionData(points)
        } else {
          setProgressionError('Invalid progression data received.')
          setProgressionData([])
        }
      }).catch(() => {
        setProgressionError('Failed to load progression chart data.')
        setProgressionData([])
      }).finally(() => {
        if (!ignore) setProgressionLoading(false)
      })
    }
    return () => { ignore = true }
  }, [hasSuperAdminAccess, dateRange, refreshTick])

  if (!hasSuperAdminAccess) {
    // Only render for superadmin and management, otherwise show nothing
    return null
  }

  const isAnyLoading = superAdminStatsLoading || paymentDataLoading || progressionLoading
  const resolutionPct = superAdminStats && superAdminStats.totalCases > 0
    ? Math.round((superAdminStats.caseResponded / superAdminStats.totalCases) * 100)
    : 0

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-start font-securitas w-full pt-2 pb-10">
      <div className="mx-auto w-full max-w-[1600px] space-y-6">
        {/* Executive Glossy Hero Header */}
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#021523] via-[#063249] to-[#0b616d] p-6 text-white shadow-[0_20px_50px_-15px_rgba(3,31,48,0.45)] ring-1 ring-inset ring-white/15 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-indigo-400/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-100 shadow-inner backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <Activity className="h-3.5 w-3.5 text-emerald-300" />
                Executive Operations Overview
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Verification Operations &amp; Telemetry
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200/90">
                Real-time screening progression, compliance SLA breakdown, and payment gateway settlement metrics across the platform.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-md">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-200/90">
                    Total Cases
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-white">
                    {superAdminStats ? superAdminStats.totalCases.toLocaleString('en-IN') : '—'}
                  </span>
                </div>
                <div className="h-8 w-px bg-white/15" />
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-200/90">
                    Response Rate
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-emerald-300">
                    {superAdminStats ? `${resolutionPct}%` : '—'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRefreshTick((t) => t + 1)}
                disabled={isAnyLoading}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-gradient-to-b from-white/20 to-white/10 px-5 text-xs font-bold uppercase tracking-wider text-white shadow-lg backdrop-blur-md transition hover:from-white/30 hover:to-white/15 active:scale-[0.98] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${isAnyLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </header>

        {superAdminStatsLoading && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center text-xs font-semibold text-slate-600 shadow-sm">
            Loading dashboard statistics...
          </div>
        )}
        {superAdminStatsError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-xs font-semibold text-rose-700 shadow-sm">
            Failed to load dashboard stats: {superAdminStatsError}
          </div>
        )}

        {superAdminStats && (
          <>
            <DashboardCards userType={user?.Usertype} stats={superAdminStats} />

            {/* Glossy Analytics Control Bar */}
            <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-5">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-500/40 via-teal-400/50 to-emerald-500/40" />

              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    <CalendarDays className="h-4 w-4 text-teal-600" />
                    Analytics Window
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[11px] font-bold text-slate-500" htmlFor="admin-txn-from">
                      From
                    </label>
                    <input
                      id="admin-txn-from"
                      type="date"
                      className="h-10 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-xs font-semibold text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/10"
                      max={dateRange.toDate}
                      value={dateRange.fromDate}
                      onChange={(e) =>
                        setDateRange((dr) => {
                          const val = e.target.value
                          if (val && val <= dr.toDate) {
                            return { ...dr, fromDate: val }
                          }
                          return dr
                        })
                      }
                    />

                    <label className="ml-1 text-[11px] font-bold text-slate-500" htmlFor="admin-txn-to">
                      To
                    </label>
                    <input
                      id="admin-txn-to"
                      type="date"
                      className="h-10 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-xs font-semibold text-slate-800 shadow-inner outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/10"
                      min={dateRange.fromDate}
                      max={formatDate(new Date())}
                      value={dateRange.toDate}
                      onChange={(e) =>
                        setDateRange((dr) => {
                          const val = e.target.value
                          if (val && val >= dr.fromDate) {
                            return { ...dr, toDate: val }
                          }
                          return dr
                        })
                      }
                    />
                  </div>
                </div>

                {/* Timeframe Switcher Pills */}
                <div className="inline-flex self-start rounded-2xl border border-slate-200/80 bg-slate-100/90 p-1 shadow-inner lg:self-auto">
                  {(['daily', 'weekly', 'monthly'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      className={`cursor-pointer rounded-xl px-4 py-1.5 text-xs font-bold uppercase transition-all ${
                        timeframe === tf
                          ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Appeals & Verification Progression Charts */}
            <div>
              {progressionLoading && (
                <div className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-3 text-center text-xs font-semibold text-slate-600 shadow-sm">
                  Loading progression chart...
                </div>
              )}
              {progressionError && (
                <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-semibold text-rose-700 shadow-sm">
                  {progressionError}
                </div>
              )}
              <DashboardCharts
                timeframe={timeframe}
                progressionData={progressionData}
                distribution={{
                  total: superAdminStats.totalCases || 0,
                  pending: superAdminStats.casePending || 0,
                  responded: superAdminStats.caseResponded || 0,
                  rejected: superAdminStats.caseRejected || 0
                }}
              />
            </div>

            <div>
              {paymentDataLoading && (
                <div className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-4 text-center text-xs font-semibold text-slate-600 shadow-sm">
                  Loading transaction &amp; revenue analytics...
                </div>
              )}
              {paymentDataError && (
                <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-xs font-semibold text-rose-700 shadow-sm">
                  Failed to load transaction stats: {paymentDataError}
                </div>
              )}
              <TransactionTelemetryChart timeframe={timeframe} records={allRecords} />
            </div>
          </>
        )}
      </div>
    </main>
  )
}

export default AdminDashboard
