import { useLocation, Link, Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'
import { type MenuRoute, getDefaultDashboardRoute, isInternalClientRole } from './auth-context'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import ServiceRequest from './Components/ServiceRequest'
import ServiceRequestReview from './Components/ServiceRequestReview'
import CandidateVerificationForm from './Components/CandidateVerificationForm'
import Contributor from './Components/Contributor'
import OrgMaster from './Components/OrgMaster'
import UserMaster from './Components/Usermaster'
import Recyclebin from './Components/Recyclebin'
import OtherServices from './Components/OtherServices'
import Invoice from './Components/Invoice'
import AcknowledgementSlip from './Components/PaymentInvoice'
import ClientRequest from './Components/ClientRequest'
import RecentAppealsTable from './Components/RecentAppealsTable'
import ConAdminUsermaster from './ContributorAdmin/ConAdminUsermaster'
import ConUserAddEmployee from './ContributorUser/ConUserAddEmployee'
import Client from './Components/Client'
import Navbar from './Components/Navbar'
import Sidebar from './Components/Sidebar'
import { flattenMenu, menuPath } from './Components/sidebar-utils'
import bgVideo from './assets/video/the_element_related_to_BGV.mp4'
import DashboardCards, {
  type DashboardStats,
  type FacilitatorDashboardCounts
} from './Components/DashboardCards'
import DashboardCharts, {
  TransactionTelemetryChart,
  type ProgressionPoint,
  type ComplianceDistribution
} from './Components/DashboardCharts'
import {
  type VerificationRecord
} from './Components/CandidateVerificationForm'
import { axios, API_ENDPOINTS, getAPI_HEADER } from './endpoint'
import ConAdminAddEmployee from './ContributorAdmin/ConAdminAddEmployee'
import ContributorDashboard from './ContributorDashboard'
import ClientDashboard from './ClientDashboard'
import AdminDashboard from './Components/AdminDashboard'
import ManagementDashboard from './Components/ManagementDashboard'
import AllTransactions from './Components/AllTransactions'
import ClientProfile from './Components/ClientProfile'
import Facilitatororgmap from './Components/Facilitatororgmap'
import MasterManage from './Components/MasterManage'
import InternalCandidateVerification from './Components/InternalCandidateVerification'
import Profile from './Components/Profile'
const EXTERNAL_LINKS: Record<string, boolean> = {
  'Privacypolicy.tsx': true,
  'Termsandconditions.tsx': true
}
import { Activity, CheckCircle2 } from 'lucide-react'

function MenuComponent({ item }: { item: MenuRoute | undefined }) {
  const { user } = useAuth()
  if (!item) return null
  if (item.components === 'ServiceRequest.tsx') return <ServiceRequest />
  if (item.components === 'ServiceRequestReview.tsx') return <ServiceRequestReview />
  if (item.components === 'ConUserAddEmployee.tsx') return <ConUserAddEmployee />
  if (item.components === 'ConAdminAddEmployee.tsx') return <ConAdminAddEmployee />
  if (item.components === 'Client.tsx') return <Client/>
  if (item.components === 'ClientRequest.tsx') return <ClientRequest />
  if (item.components === 'CandidateVerificationForm.tsx') return <CandidateVerificationForm />
  if (item.components === 'Contributor.tsx') return <Contributor />
  if (item.components === 'OrgMaster.tsx') return <OrgMaster />
  if (item.components === 'Usermaster.tsx') return <UserMaster />
  if (item.components === 'Recyclebin.tsx') return <Recyclebin />
  if (item.components === 'OtherServices.tsx') return <OtherServices />
  if (item.components === 'Invoice.tsx') return <Invoice />
  if (item.components === 'PaymentInvoice.tsx' || item.components === 'AcknowledgementSlip.tsx') {
    return <AcknowledgementSlip />
  }
  if (item.components === 'ConAdminUsermaster.tsx') return <ConAdminUsermaster />
  if (item.components === 'ContributorServicerequest.tsx') return <ServiceRequest />
  if (item.components === 'ContributorDashboard.tsx') return <ContributorDashboard />
  if (item.components === 'ClientDashboard.tsx') return <ClientDashboard />
  if (item.components === 'AdminDashboard.tsx') return <AdminDashboard />
  if (item.components === 'ManagementDashboard.tsx') return <ManagementDashboard />
  if (item.components === 'AllTransactions.tsx') return <AllTransactions />
  if (item.components === 'ClientProfile.tsx') return <ClientProfile />
  if (item.components === 'Facilitatororgmap.tsx') return <Facilitatororgmap />
  if (item.components === 'MasterManage.tsx') return <MasterManage />
  if (item.components === 'InternalCandidateVerification.tsx') return <InternalCandidateVerification />
  if (item.components === 'Profile.tsx') return <Profile />

  return null
}

function Dashboard() {
  const { user, menu, isMenuLoading, menuError } = useAuth()
  const location = useLocation()

  const [sidebarState, setSidebarState] = useState<'full' | 'mini' | 'closed'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'closed'
    }
    return 'full'
  })

  // Auto-close sidebar on mobile on route change
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarState('closed')
    }
  }, [location.pathname])

  // Handle window resize between desktop and mobile
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setSidebarState((prev) => (prev === 'mini' ? 'closed' : prev))
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const menuItems = flattenMenu(menu)

  const userTypeNorm = (user?.Usertype || '').toLowerCase().trim().replace(/[\s_-]+/g, '')
  const isInternalClientUser = isInternalClientRole(user?.Usertype)
  const isClientUser = userTypeNorm === 'client'
  const isContributorUser = userTypeNorm.includes('contributor')
  const isFacilitatorUser = userTypeNorm === 'fascilator' || userTypeNorm === 'facilitator'
  const showComplianceCharts = !isClientUser && !isContributorUser

  const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [isRecordsLoading, setIsRecordsLoading] = useState(false)
  const [facilitatorCounts, setFacilitatorCounts] = useState<FacilitatorDashboardCounts | null>(null)
  const [facilitatorChartRecords, setFacilitatorChartRecords] = useState<Array<{
    submittedAt: string
    status: VerificationRecord['status']
  }>>([])
  const [facilitatorDashboardLoading, setFacilitatorDashboardLoading] = useState(false)
  const [facilitatorDashboardError, setFacilitatorDashboardError] = useState<string | null>(null)

  const loadFacilitatorDashboard = useCallback(async () => {
    setFacilitatorDashboardLoading(true)
    setFacilitatorDashboardError(null)
    try {
      const response = await axios.post(
        API_ENDPOINTS.FacilitatorDashboard,
        {},
        { headers: getAPI_HEADER() }
      )
      const counts = response.data?.counts
      if (!counts || typeof counts.total !== 'number') {
        throw new Error('The facilitator dashboard returned an invalid response.')
      }
      setFacilitatorCounts(counts)
      const rows = Array.isArray(response.data?.data) ? response.data.data : []
      setFacilitatorChartRecords(rows.map((row: { CreatedAt?: string; Status?: string }) => {
        const status = String(row.Status || '').toLowerCase().replace(/[\s_-]+/g, '')
        return {
          submittedAt: row.CreatedAt || '',
          status: status === 'approved' || status === 'downloaded'
            ? 'Verified'
            : status === 'inprogress' || status === 'appeal'
              ? 'In Progress'
              : status === 'rejected'
                ? 'Rejected'
                : 'Pending'
        }
      }))
    } catch (error: any) {
      setFacilitatorCounts(null)
      setFacilitatorChartRecords([])
      setFacilitatorDashboardError(
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error?.message ||
        'Unable to load facilitator dashboard counts.'
      )
    } finally {
      setFacilitatorDashboardLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isFacilitatorUser && location.pathname === '/dashboard') {
      void loadFacilitatorDashboard()
    } else {
      setFacilitatorCounts(null)
      setFacilitatorChartRecords([])
      setFacilitatorDashboardError(null)
    }
  }, [isFacilitatorUser, location.pathname, user?.id, loadFacilitatorDashboard])

  // Dynamic records loaded directly from live API (ClientEmpData / ClientEmpStatus)
  const [allRecords, setAllRecords] = useState<VerificationRecord[]>([])

  // Unified client identification mapped to authenticated user
  const clientInfo = useMemo(() => {
    const idStr = user?.id ? `CL-${user.id}` : ''
    const nameStr =
      user?.CompanyName 
    const emailStr = (
      user?.EmailID ||
      'Client.worktrial@Securitas-india.com'
    ).trim()
    const derivedClientId =
      (user as any)?.clientId ||
      (user as any)?.ClientId ||
      (user as any)?.clientEmployeeId ||
      idStr ||
      (user?.username ? `CL-${user.username.split('@')[0]}` : 'CL-2026')
    return {
      clientId: derivedClientId,
      clientName: nameStr,
      clientEmail: emailStr,
      rawId: user?.id ? String(user.id) : '',
    }
  }, [user])



  useEffect(() => {
    try {
      localStorage.removeItem('worktrail_verification_records')
    } catch {}

  }, [location.pathname, user])

  // Dynamic records for stats & telemetry charts
  const filteredRecords = allRecords

  // 1. Dynamic Dashboard Stats
  const stats: DashboardStats = {
    totalCases: filteredRecords.length,
    casePending: filteredRecords.filter(r => r.status === 'Pending' || (r.status as any) === 'In Progress').length,
    caseResponded: filteredRecords.filter(r => r.status === 'Verified').length,
    caseRejected: filteredRecords.filter(r => r.status === 'Rejected').length,
    requestsPending: filteredRecords.filter(r => r.status === 'Pending').length,
    requestsResponded: filteredRecords.filter(r => r.status === 'Verified').length,
  }

  // 2. Dynamic Compliance Distribution
  const distribution: ComplianceDistribution = {
    total: isFacilitatorUser ? facilitatorCounts?.total || 0 : filteredRecords.length,
    pending: isFacilitatorUser
      ? (facilitatorCounts?.pending || 0) + (facilitatorCounts?.inProgress || 0)
      : stats.casePending,
    responded: isFacilitatorUser
      ? (facilitatorCounts?.approved || 0) + (facilitatorCounts?.downloaded || 0)
      : stats.caseResponded,
    rejected: isFacilitatorUser ? facilitatorCounts?.rejected || 0 : stats.caseRejected,
    ...(isFacilitatorUser ? { appeal: facilitatorCounts?.appeal || 0 } : {}),
  }

  // 3. Dynamic Progression Points based on Timeframe
  const getProgressionData = (): ProgressionPoint[] => {
    if (timeframe === 'daily') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      const counts: Record<string, { logged: number; completed: number }> = {}
      days.forEach(d => { counts[d] = { logged: 0, completed: 0 } })

      const chartRecords = isFacilitatorUser ? facilitatorChartRecords : filteredRecords
      chartRecords.forEach(r => {
        const d = new Date(r.submittedAt)
        const dayIdx = (d.getDay() + 6) % 7 // 0 = Mon, 6 = Sun
        const dayName = days[dayIdx]
        if (counts[dayName]) {
          counts[dayName].logged += 1
          if (r.status === 'Verified') {
            counts[dayName].completed += 1
          }
        }
      })

      return days.map(day => ({
        label: day,
        logged: counts[day].logged,
        completed: counts[day].completed
      }))
    } else if (timeframe === 'weekly') {
      const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4']
      const counts: Record<string, { logged: number; completed: number }> = {}
      weeks.forEach(w => { counts[w] = { logged: 0, completed: 0 } })

      const chartRecords = isFacilitatorUser ? facilitatorChartRecords : filteredRecords
      chartRecords.forEach(r => {
        const d = new Date(r.submittedAt)
        const dateNum = d.getDate()
        const weekIdx = Math.min(Math.floor((dateNum - 1) / 7), 3)
        const weekName = weeks[weekIdx]
        if (counts[weekName]) {
          counts[weekName].logged += 1
          if (r.status === 'Verified') {
            counts[weekName].completed += 1
          }
        }
      })

      return weeks.map(w => ({
        label: w,
        logged: counts[w].logged,
        completed: counts[w].completed
      }))
    } else {
      // monthly
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      const counts: Record<string, { logged: number; completed: number }> = {}
      months.forEach(m => { counts[m] = { logged: 0, completed: 0 } })

      const chartRecords = isFacilitatorUser ? facilitatorChartRecords : filteredRecords
      chartRecords.forEach(r => {
        const d = new Date(r.submittedAt)
        const mIdx = d.getMonth()
        const mName = months[mIdx]
        if (counts[mName]) {
          counts[mName].logged += 1
          if (r.status === 'Verified') {
            counts[mName].completed += 1
          }
        }
      })

      return months.map(m => ({
        label: m,
        logged: counts[m].logged,
        completed: counts[m].completed
      }))
    }
  }

  const progressionData = getProgressionData()

  if (isInternalClientUser && location.pathname === '/CandidateVerification') {
    return <Navigate to="/InternalCandidateVerification" replace />
  }

  // If user is Client and currently on the /CandidateVerification route, render the verification form
  if (user?.Usertype?.toLowerCase() === 'client' && location.pathname === '/CandidateVerification') {
    return <CandidateVerificationForm />
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex font-securitas w-full">
      <Sidebar
        state={sidebarState}
        onClose={() => setSidebarState('closed')}
        userType={user?.Usertype}
        menu={menu}
        isLoading={isMenuLoading}
        error={menuError}
      />
      <section className="flex-1 flex flex-col justify-between min-h-screen bg-[#F8FAFC] p-6 sm:p-8 transition-all duration-300 overflow-x-hidden">
        <div>
          <Navbar sidebarState={sidebarState} onToggleSidebar={() => {
            setSidebarState((prev) => {
              if (window.innerWidth < 768) {
                return prev === 'closed' ? 'full' : 'closed'
              }
              if (prev === 'full') return 'mini'
              if (prev === 'mini') return 'closed'
              return 'full'
            })
          }} />

          {location.pathname === '/dashboard' ? (
            <>
              {/* Success Notification Banner if just submitted */}
              {location.state?.newRequestId && (
                <div className="mb-6 p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 flex items-center justify-between text-emerald-900 shadow-sm animate-fade-in">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-emerald-900">
                        Candidate Verificatdkdkion Request {location.state.newRequestId} Submitted!
                      </h4>
                      <p className="text-[11px] text-emerald-700 mt-0.5">
                        Request for <strong>{location.state.candidateName || 'Candidate'}</strong> is now queued as <strong>'Pending'</strong> and shown in the table below.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Executive Glossy Banner Card */}
              <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#021523] via-[#063249] to-[#0b616d] text-white p-7 sm:p-8 mb-7 shadow-[0_20px_50px_-15px_rgba(3,31,48,0.45)] ring-1 ring-inset ring-white/15 flex flex-col justify-between min-h-[220px]">
                {/* Background Video */}
                <div className="absolute inset-0 w-full h-full z-0 overflow-hidden pointer-events-none opacity-40">
                  <video
                    className="object-fill absolute inset-0 w-full h-full object-cover mix-blend-overlay"
                    autoPlay
                    muted
                    loop
                    playsInline
                  >
                    <source src={bgVideo} type="video/mp4" />
                  </video>
                  <div className="absolute inset-0 bg-gradient-to-l from-[#021523]/95 via-[#031f30]/55 to-transparent z-10"></div>
                </div>

                {/* Ambient Specular Glows */}
                <div className="pointer-events-none absolute -left-16 -top-20 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl z-0" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent z-10" />

                {/* Content */}
                <div className="relative z-10 max-w-xl mt-auto ml-auto flex flex-col items-end">
                  <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-100 shadow-inner backdrop-blur-md">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                    <Activity className="h-3.5 w-3.5 text-emerald-300" />
                    {user?.Usertype?.toLowerCase() === 'client' ? 'Client Screening Workspace' : 'Live Verification Network'}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 text-right">
                    {user?.Usertype?.toLowerCase() === 'client' ? 'CLIENT VERIFICATION PORTAL' : 'WORKTRAIL DASHBOARD'}
                  </h2>
                  <p className="text-slate-200/90 text-xs sm:text-sm text-end leading-relaxed">
                    {user?.Usertype?.toLowerCase() === 'client'
                      ? 'Submit candidate verification requests and monitor live background screening progress in real-time.'
                      : 'Candidate background verification portal. Access compliance audit parameters, telemetry signals, and physical checks.'}
                  </p>
                </div>
              </div>

              {/* Six Metrics Cards Component */}
              {isFacilitatorUser && facilitatorDashboardError && (
                <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  <span>{facilitatorDashboardError}</span>
                  <button
                    type="button"
                    onClick={() => void loadFacilitatorDashboard()}
                    disabled={facilitatorDashboardLoading}
                    className="rounded-lg border border-rose-300 px-3 py-1.5 font-semibold hover:bg-rose-100 disabled:opacity-60"
                  >
                    {facilitatorDashboardLoading ? 'Retrying…' : 'Retry'}
                  </button>
                </div>
              )}
              {isFacilitatorUser && facilitatorDashboardLoading && !facilitatorCounts ? (
                <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  Loading counts for your mapped organizations…
                </div>
              ) : (
                <DashboardCards
                  userType={user?.Usertype}
                  stats={stats}
                  facilitatorCounts={facilitatorCounts}
                />
              )}

              {/* Switcher Header & Charts Component - Hidden for Client and Contributor roles (Contributor User & Admin) per user request */}
              {showComplianceCharts && (
                <>
                  <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-4 sm:p-5 mb-6 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.08)] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-500/40 via-teal-400/50 to-emerald-500/40" />
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-none uppercase">
                        Compliance Analytics
                      </h3>
                      <span className="text-[10px] text-slate-400 font-bold tracking-widest mt-1.5 block">
                        SENTINEL TELEMETRY CHARTS
                      </span>
                    </div>
                    <div className="bg-slate-100/90 border border-slate-200/80 rounded-2xl p-1 inline-flex self-start sm:self-auto gap-1 text-xs font-bold text-slate-500 shadow-inner">
                      <button
                        type="button"
                        onClick={() => setTimeframe('daily')}
                        className={`px-4 py-1.5 rounded-xl uppercase cursor-pointer transition-all ${
                          timeframe === 'daily'
                            ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm'
                            : 'hover:text-slate-900 text-slate-600'
                        }`}
                      >
                        Daily
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimeframe('weekly')}
                        className={`px-4 py-1.5 rounded-xl uppercase cursor-pointer transition-all ${
                          timeframe === 'weekly'
                            ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm'
                            : 'hover:text-slate-900 text-slate-600'
                        }`}
                      >
                        Weekly
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimeframe('monthly')}
                        className={`px-4 py-1.5 rounded-xl uppercase cursor-pointer transition-all ${
                          timeframe === 'monthly'
                            ? 'bg-gradient-to-r from-[#064e5b] to-[#0d9488] text-white shadow-sm'
                            : 'hover:text-slate-900 text-slate-600'
                        }`}
                      >
                        Monthly
                      </button>
                    </div>
                  </div>

                  {/* Two Column Charts Component */}
                  <DashboardCharts
                    timeframe={timeframe}
                    progressionData={progressionData}
                    distribution={distribution}
                  />

                  {/* Superadmin & Management: Full-Width Transaction & Revenue Telemetry Chart Under Compliance Analytics */}
                  {userTypeNorm === 'superadmin' && (
                    <div className="mt-8">
                      <TransactionTelemetryChart timeframe={timeframe} records={allRecords} />
                    </div>
                  )}
                </>
              )}

              {/* Recent Appeals Title & Subtitle */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 mt-8 select-none rounded-3xl border border-slate-200/80 bg-white/90 px-5 py-4 shadow-[0_10px_28px_-16px_rgba(15,23,42,0.08)]">
                <div className="flex flex-col gap-1">
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-none uppercase">
                    {user?.Usertype?.toLowerCase() === 'client' ? 'Candidate Verification Requests' : 'Recent Appeals'}
                  </h3>
                  <span className="text-[10px] text-slate-400 font-bold tracking-widest mt-1 block">
                    {user?.Usertype?.toLowerCase() === 'client' ? 'LIVE VERIFICATION STATUS & CANDIDATE LOGS' : 'VERIFICATION LOGS & APPEALS ACTION'}
                  </span>
                </div>
                {clientInfo.clientId && (
                  <div className="inline-flex items-center gap-2.5 px-4 py-2 bg-slate-50 rounded-2xl border border-slate-200/80 shadow-2xs text-xs">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md border border-teal-200/70">
                      Client ID
                    </span>
                    <span className="font-extrabold text-slate-900">{clientInfo.clientId}</span>
                    {clientInfo.clientName && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="font-semibold text-slate-600 truncate max-w-[180px]">{clientInfo.clientName}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Recent Appeals Data Table */}
              <RecentAppealsTable
                records={allRecords}
                onRecordsLoaded={(recs) => setAllRecords(recs)}
                refreshing={isRecordsLoading}
                isClient={isClientUser}
                defaultClientId={clientInfo.clientId}
              />
            </>
          ) : location.pathname === '/ServiceRequestReview' || location.pathname.startsWith('/ServiceRequestReview') ? (
            <ServiceRequestReview />
          ) : location.pathname === '/ClientRequest' || location.pathname.startsWith('/ClientRequest') ? (
            <ClientRequest />
          ) : location.pathname.toLowerCase() === '/profile' ? (
            <Profile />
          ) : (
            (() => {
              const activeMenuItem = menuItems.find((item) => menuPath(item.Route) === location.pathname) ||
                (location.pathname === '/PaymentInvoice'
                  ? { Route: '/PaymentInvoice', components: 'PaymentInvoice.tsx' }
                  : undefined)
              if (activeMenuItem && activeMenuItem.components && EXTERNAL_LINKS[activeMenuItem.components]) {
                return null
              }
              if (!activeMenuItem) {
                return <Navigate to={getDefaultDashboardRoute(user?.Usertype)} replace />
              }
              return <MenuComponent item={activeMenuItem} />
            })()
          )}
        </div>

        {/* Secure Network Footer */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-12 border-t border-slate-100 pt-6">
          <span>WALSONS SECURED NETWORK</span>
          <div className="flex items-center gap-4">
            {!isClientUser && !isInternalClientUser && (
              <>
                <Link to="/Privacypolicy" className="hover:underline text-slate-400">PRIVACY POLICY</Link>
                <span>|</span>
              </>
            )}
            <span>COPYRIGHT © DESIGNED & DEVELOPED BY SECURITAS BGV 2026</span>
          </div>
        </div>
      </section>
    </main>
  )
}

export default Dashboard
