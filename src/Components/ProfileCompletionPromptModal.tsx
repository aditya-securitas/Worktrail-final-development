import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ShieldAlert,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react'
import { useAuth } from '../useAuth'
import {
  formatRoleBadge,
  getMissingProfileFields,
  getProfileCompletion,
  isClientOrInternalClientRole,
  PROFILE_COMPLETION_PROMPT_KEY,
} from '../auth-context'
import { axios, API_ENDPOINTS, getAPI_HEADER } from '../endpoint'

export default function ProfileCompletionPromptModal() {
  const { isAuthenticated, user, updateUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const isClientRole = isClientOrInternalClientRole(user?.Usertype)
  const isOnProfileRoute = location.pathname.toLowerCase() === '/profile'

  const [isOpen, setIsOpen] = useState(false)
  const [profileSnapshot, setProfileSnapshot] = useState<Record<string, any> | null>(null)
  const fetchingRef = useRef(false)
  const userRef = useRef(user)

  useEffect(() => {
    userRef.current = user
  }, [user])

  const dismissPrompt = useCallback(() => {
    try {
      sessionStorage.removeItem(PROFILE_COMPLETION_PROMPT_KEY)
    } catch {
      // ignore storage errors
    }
    setIsOpen(false)
  }, [])

  const handleUpdateProfile = useCallback(() => {
    dismissPrompt()
    navigate('/Profile')
  }, [dismissPrompt, navigate])

  useEffect(() => {
    if (!isAuthenticated || !user?.EmailID || !isClientRole || isOnProfileRoute) {
      return
    }

    let pending = false
    try {
      pending = sessionStorage.getItem(PROFILE_COMPLETION_PROMPT_KEY) === '1'
    } catch {
      pending = false
    }

    if (!pending || fetchingRef.current) {
      return
    }

    let cancelled = false
    fetchingRef.current = true

    axios
      .get(API_ENDPOINTS.users.profile, {
        headers: getAPI_HEADER(),
      })
      .then((response) => {
        if (cancelled) return
        const record = response.data?.user ?? response.data?.data ?? response.data
        const mergedProfile: Record<string, any> =
          record && typeof record === 'object'
            ? { ...userRef.current, ...record, hasPassword: Boolean(record.password || userRef.current?.hasPassword) }
            : { ...userRef.current }

        if (record && typeof record === 'object') {
          updateUser?.({
            FirstName: String(record.FirstName ?? ''),
            LastName: String(record.LastName ?? ''),
            CompanyName: String(record.CompanyName ?? userRef.current?.CompanyName ?? ''),
            CompanyCode: String(record.CompanyCode ?? userRef.current?.CompanyCode ?? ''),
            GSTNumber: String(record.GSTNumber ?? ''),
            Address: String(record.Address ?? ''),
            City: String(record.City ?? ''),
            State: String(record.State ?? ''),
            Country: String(record.Country ?? ''),
            ZIPcode: String(record.ZIPcode ?? ''),
            hasPassword: Boolean(record.password || userRef.current?.hasPassword),
          })
        }

        const missing = getMissingProfileFields(mergedProfile)
        if (missing.length > 0) {
          setProfileSnapshot(mergedProfile)
          setIsOpen(true)
        } else {
          try {
            sessionStorage.removeItem(PROFILE_COMPLETION_PROMPT_KEY)
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (cancelled) return
        const fallbackProfile = userRef.current
        const missing = getMissingProfileFields(fallbackProfile)
        if (missing.length > 0 && fallbackProfile) {
          setProfileSnapshot(fallbackProfile)
          setIsOpen(true)
        }
      })
      .finally(() => {
        fetchingRef.current = false
      })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isClientRole, isOnProfileRoute, user?.EmailID, updateUser])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        dismissPrompt()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, dismissPrompt])

  const completion = useMemo(
    () => getProfileCompletion(profileSnapshot || user),
    [profileSnapshot, user],
  )
  const missingFields = useMemo(
    () => getMissingProfileFields(profileSnapshot || user),
    [profileSnapshot, user],
  )

  if (!isAuthenticated || !isClientRole || isOnProfileRoute || !isOpen || missingFields.length === 0) {
    return null
  }

  const displayName =
    [profileSnapshot?.FirstName || user?.FirstName, profileSnapshot?.LastName || user?.LastName]
      .filter(Boolean)
      .join(' ') ||
    profileSnapshot?.CompanyName ||
    user?.CompanyName ||
    user?.EmailID ||
    'Client'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-completion-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in select-none"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl animate-scale-in">
        {/* Top Corporate Banner */}
        <div className="relative bg-gradient-to-r from-[#031f30] via-[#07364a] to-[#0680A6] px-6 py-5 text-white">
          <div className="absolute -right-12 -top-12 h-36 w-36 rounded-full bg-cyan-400/15 blur-2xl pointer-events-none" />

          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/20 shadow-inner backdrop-blur-xs">
                <UserCog className="h-6 w-6 text-cyan-200" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/30 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 mb-1">
                  <ShieldAlert className="h-3 w-3" />
                  {formatRoleBadge(user?.Usertype || 'Client')} • Action Recommended
                </div>
                <h2
                  id="profile-completion-modal-title"
                  className="text-lg sm:text-xl font-extrabold tracking-tight text-white"
                >
                  Kindly Update Your Profile Details
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissPrompt}
              aria-label="Skip for now"
              className="rounded-xl p-1.5 text-white/70 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-5">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Welcome, <span className="font-bold text-slate-900">{displayName}</span>. Some required account, GST, or registered address details are missing from your profile. Completing these details ensures accurate billing, GST acknowledgement slips, and seamless verification workflows.
          </p>

          {/* Profile Completion Progress Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-slate-600">
                <Sparkles className="h-3.5 w-3.5 text-[#0680A6]" />
                Profile Completion
              </span>
              <span className="text-[#0680A6] font-extrabold">
                {completion.percentage}% ({completion.completed}/{completion.total})
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0680A6] to-[#10B981] transition-all duration-500"
                style={{ width: `${completion.percentage}%` }}
              />
            </div>
          </div>

          {/* Missing Details Section */}
          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/60 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Details Missed ({missingFields.length})</span>
              </div>
              <span className="text-[11px] font-semibold text-amber-700">
                Pending update
              </span>
            </div>

            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
              {missingFields.map((field) => (
                <span
                  key={field.key}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  {field.label}
                </span>
              ))}
            </div>
          </div>

          {/* Bottom Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={dismissPrompt}
              className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 active:scale-[0.99] text-slate-700 text-xs sm:text-sm font-bold tracking-wide transition cursor-pointer"
            >
              <Clock className="h-4 w-4 text-slate-500" />
              Skip for Now
            </button>

            <button
              type="button"
              onClick={handleUpdateProfile}
              className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-gradient-to-r from-[#031f30] via-[#065173] to-[#0680A6] hover:brightness-110 active:scale-[0.99] text-white text-xs sm:text-sm font-bold tracking-wide shadow-lg shadow-cyan-900/20 transition cursor-pointer"
            >
              Update Profile
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
