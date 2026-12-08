import { Folder, Clock, Check, CheckCircle2, AlertTriangle, HelpCircle, ThumbsUp } from 'lucide-react'

export interface DashboardStats {
  totalCases: number
  casePending: number
  caseResponded: number
  caseRejected: number
  requestsPending: number
  requestsResponded: number
}

export interface FacilitatorDashboardCounts {
  total: number
  pending: number
  inProgress: number
  approved: number
  downloaded: number
  appeal: number
  rejected: number
  downloadStatusComplete: number
}

interface DashboardCardsProps {
  userType?: string
  stats?: Partial<DashboardStats>
  facilitatorCounts?: FacilitatorDashboardCounts | null
}

export function DashboardCards({ userType, stats, facilitatorCounts }: DashboardCardsProps) {
  const ut = (userType || '').toLowerCase().trim().replace(/[\s_-]+/g, '')
  const isFacilitator = ut === 'fascilator' || ut === 'facilitator'
  const isContributor = ut.includes('contributor') || isFacilitator
  const isClient = ut === 'client'

  const formatNumber = (val: number | undefined, fallback: number = 0) => {
    const num = val !== undefined ? val : fallback
    return String(num).padStart(2, '0')
  }

  const clientCards = [
    {
      title: 'TOTAL REQUESTS',
      value: formatNumber(stats?.totalCases, 0),
      sub: 'All submitted requests',
      icon: Folder,
      colorClass: 'text-indigo-700',
      topBar: 'from-indigo-500 via-violet-500 to-sky-400',
      iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/25',
      glowBg: 'bg-indigo-400/10',
    },
    {
      title: 'PENDING REQUESTS',
      value: formatNumber(stats?.casePending, 0),
      sub: 'Awaiting verifier review',
      icon: Clock,
      colorClass: 'text-amber-700',
      topBar: 'from-amber-500 via-orange-500 to-yellow-400',
      iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25',
      glowBg: 'bg-amber-400/10',
    },
    {
      title: 'REJECTED REQUESTS',
      value: formatNumber(stats?.caseRejected, 0),
      sub: 'Discrepancy / Rejected',
      icon: AlertTriangle,
      colorClass: 'text-rose-700',
      topBar: 'from-rose-500 via-red-500 to-orange-400',
      iconBg: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-500/25',
      glowBg: 'bg-rose-400/10',
    },
    {
      title: 'VERIFIED REQUESTS',
      value: formatNumber(stats?.caseResponded, 0),
      sub: 'Cleared verifications',
      icon: CheckCircle2,
      colorClass: 'text-emerald-700',
      topBar: 'from-emerald-500 via-teal-500 to-cyan-400',
      iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
      glowBg: 'bg-emerald-400/10',
    },
  ]

  const cards = [
    {
      title: 'TOTAL CASES',
      value: formatNumber(stats?.totalCases, 0),
      sub: 'Database records',
      icon: Folder,
      colorClass: 'text-indigo-700',
      topBar: 'from-indigo-500 via-violet-500 to-sky-400',
      iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/25',
      glowBg: 'bg-indigo-400/10',
    },
    {
      title: 'CASE PENDING',
      value: formatNumber(stats?.casePending, 0),
      sub: 'Active running checks',
      icon: Clock,
      colorClass: 'text-amber-700',
      topBar: 'from-amber-500 via-orange-500 to-yellow-400',
      iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25',
      glowBg: 'bg-amber-400/10',
    },
    {
      title: 'CASE RESPONDED',
      value: formatNumber(stats?.caseResponded, 0),
      sub: 'Completed checks',
      icon: CheckCircle2,
      colorClass: 'text-emerald-700',
      topBar: 'from-emerald-500 via-teal-500 to-cyan-400',
      iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
      glowBg: 'bg-emerald-400/10',
    },
    {
      title: 'CASE REJECTED',
      value: formatNumber(stats?.caseRejected, 0),
      sub: 'Disputed compliance',
      icon: AlertTriangle,
      colorClass: 'text-rose-700',
      topBar: 'from-rose-500 via-red-500 to-orange-400',
      iconBg: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-500/25',
      glowBg: 'bg-rose-400/10',
    },
    {
      title: 'REQUESTS PENDING',
      value: formatNumber(stats?.requestsPending, 0),
      sub: 'Running queries',
      icon: HelpCircle,
      colorClass: 'text-sky-700',
      topBar: 'from-sky-500 via-blue-500 to-cyan-400',
      iconBg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/25',
      glowBg: 'bg-sky-400/10',
    },
    {
      title: 'REQUESTS RESPONDED',
      value: formatNumber(stats?.requestsResponded, 0),
      sub: 'Completed queries',
      icon: ThumbsUp,
      colorClass: 'text-fuchsia-700',
      topBar: 'from-fuchsia-500 via-pink-500 to-rose-400',
      iconBg: 'bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-pink-500/25',
      glowBg: 'bg-pink-400/10',
    },
  ]

  const facilitatorCards = [
    {
      title: 'TOTAL CASES',
      value: formatNumber(facilitatorCounts?.total),
      sub: 'Cases for mapped organizations',
      icon: Folder,
      colorClass: 'text-indigo-700',
      topBar: 'from-indigo-500 via-violet-500 to-sky-400',
      iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/25',
      glowBg: 'bg-indigo-400/10',
    },
    {
      title: 'PENDING',
      value: formatNumber(facilitatorCounts?.pending),
      sub: 'Awaiting action',
      icon: Clock,
      colorClass: 'text-amber-700',
      topBar: 'from-amber-500 via-orange-500 to-yellow-400',
      iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25',
      glowBg: 'bg-amber-400/10',
    },
    {
      title: 'IN PROGRESS',
      value: formatNumber(facilitatorCounts?.inProgress),
      sub: 'Currently being processed',
      icon: HelpCircle,
      colorClass: 'text-sky-700',
      topBar: 'from-sky-500 via-blue-500 to-cyan-400',
      iconBg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/25',
      glowBg: 'bg-sky-400/10',
    },
    {
      title: 'APPROVED',
      value: formatNumber(facilitatorCounts?.approved),
      sub: 'Approved cases',
      icon: CheckCircle2,
      colorClass: 'text-emerald-700',
      topBar: 'from-emerald-500 via-teal-500 to-cyan-400',
      iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
      glowBg: 'bg-emerald-400/10',
    },
    {
      title: 'DOWNLOADED',
      value: formatNumber(facilitatorCounts?.downloaded),
      sub: 'Downloaded cases',
      icon: ThumbsUp,
      colorClass: 'text-fuchsia-700',
      topBar: 'from-fuchsia-500 via-pink-500 to-rose-400',
      iconBg: 'bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-pink-500/25',
      glowBg: 'bg-pink-400/10',
    },
    {
      title: 'APPEALS',
      value: formatNumber(facilitatorCounts?.appeal),
      sub: 'Cases under appeal',
      icon: AlertTriangle,
      colorClass: 'text-rose-700',
      topBar: 'from-rose-500 via-red-500 to-orange-400',
      iconBg: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-500/25',
      glowBg: 'bg-rose-400/10',
    },
    {
      title: 'DOWNLOAD STATUS 1',
      value: formatNumber(facilitatorCounts?.downloadStatusComplete),
      sub: 'Records flagged as downloaded',
      icon: Check,
      colorClass: 'text-teal-700',
      topBar: 'from-teal-500 via-cyan-500 to-emerald-400',
      iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-teal-500/25',
      glowBg: 'bg-teal-400/10',
    },
  ]

  const filteredCards = isFacilitator
    ? facilitatorCards
    : isClient
      ? clientCards
      : isContributor
        ? cards.filter((card) => card.title !== 'CASE RESPONDED' && card.title !== 'CASE REJECTED')
        : cards

  const gridColsClass = isFacilitator
    ? 'grid-cols-2 md:grid-cols-4 xl:grid-cols-7'
    : filteredCards.length === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6'

  const titleSize = isClient || isContributor ? 'text-[11px]' : 'text-[10.5px]'
  const valueSize = isClient || isContributor ? 'text-3xl' : 'text-2xl sm:text-[26px]'
  const subSize = isClient || isContributor ? 'text-[11.5px]' : 'text-[11px]'
  const cardPadding = isClient || isContributor ? 'p-5 sm:p-6' : 'p-5'
  const contentSpacing = isClient || isContributor ? 'mt-4' : 'mt-3.5'

  return (
    <div className={`grid grid-cols-2 md:grid-cols-3 ${gridColsClass} gap-4 mb-7`}>
      {filteredCards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.title}
            className={`group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/70 ${cardPadding} flex flex-col shadow-[0_10px_28px_-14px_rgba(15,23,42,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/80 hover:shadow-[0_18px_36px_-14px_rgba(15,23,42,0.18)]`}
          >
            {/* Top Glossy Gradient Accent Bar */}
            <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.topBar}`} />
            <div className={`pointer-events-none absolute -right-7 -top-7 h-24 w-24 rounded-full blur-2xl ${card.glowBg}`} />

            <div className="relative z-10 flex items-start justify-between gap-2 mb-2">
              <span className={`font-extrabold text-slate-500 tracking-wider uppercase leading-snug ${titleSize}`}>
                {card.title}
              </span>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md ring-1 ring-inset ring-white/30 ${card.iconBg}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>

            <div className={`relative z-10 ${contentSpacing}`}>
              <span className={`font-extrabold block tabular-nums tracking-tight ${valueSize} ${card.colorClass}`}>
                {card.value}
              </span>
              <span className={`text-slate-500 font-medium mt-1.5 block ${subSize}`}>{card.sub}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
export default DashboardCards
