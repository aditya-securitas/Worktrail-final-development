import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Hash,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react'
import { axios, API_ENDPOINTS, getAPI_HEADER } from '../endpoint'
import { useAuth } from '../useAuth'
import { getProfileCompletion } from '../auth-context'

type ProfileFormState = {
  username: string
  EmailID: string
  FirstName: string
  LastName: string
  CompanyName: string
  CompanyCode: string
  GSTNumber: string
  Address: string
  City: string
  State: string
  Country: string
  ZIPcode: string
  Usertype: string
  activestatus: string
  created_at: string
  password: string
}

const mapRecordToForm = (data: any, fallbackUser?: any): ProfileFormState => ({
  username: String(data?.username ?? fallbackUser?.username ?? ''),
  EmailID: String(data?.EmailID ?? data?.email ?? fallbackUser?.EmailID ?? ''),
  FirstName: String(data?.FirstName ?? fallbackUser?.FirstName ?? ''),
  LastName: String(data?.LastName ?? fallbackUser?.LastName ?? ''),
  CompanyName: String(data?.CompanyName ?? fallbackUser?.CompanyName ?? ''),
  CompanyCode: String(data?.CompanyCode ?? fallbackUser?.CompanyCode ?? ''),
  GSTNumber: String(data?.GSTNumber ?? ''),
  Address: String(data?.Address ?? ''),
  City: String(data?.City ?? ''),
  State: String(data?.State ?? ''),
  Country: String(data?.Country ?? ''),
  ZIPcode: String(data?.ZIPcode ?? ''),
  Usertype: String(data?.Usertype ?? fallbackUser?.Usertype ?? ''),
  activestatus: String(data?.activestatus ?? fallbackUser?.activestatus ?? '1'),
  created_at: String(data?.created_at ?? fallbackUser?.created_at ?? ''),
  password: String(data?.password ?? ''),
})

const formatRoleBadge = (role: string): string => {
  const norm = role.toLowerCase().trim().replace(/[\s_-]+/g, '')
  if (norm === 'fascilator' || norm === 'facilitator') return 'Facilitator'
  if (norm === 'superadmin') return 'Superadmin'
  if (norm === 'contributoradmin') return 'Contributor Admin'
  if (norm === 'contributoruser') return 'Contributor User'
  if (norm === 'internalclient' || norm === 'internetclient') return 'Internal Client'
  return role || 'User'
}

const Profile: React.FC = () => {
  const { user, updateUser } = useAuth()
  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])

  const [form, setForm] = useState<ProfileFormState>(() => mapRecordToForm(user, user))
  const [initialForm, setInitialForm] = useState<ProfileFormState>(() => mapRecordToForm(user, user))
  const [loading, setLoading] = useState<boolean>(true)
  const [saving, setSaving] = useState<boolean>(false)
  const [showPassword, setShowPassword] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const loadProfile = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await axios.get(API_ENDPOINTS.users.profile, {
        headers: getAPI_HEADER(),
      })
      const record = response.data?.user ?? response.data?.data ?? response.data
      if (!record || typeof record !== 'object') {
        throw new Error('Invalid profile response received from server.')
      }
      const nextState = mapRecordToForm(record, userRef.current)
      setForm(nextState)
      setInitialForm(nextState)
      updateUser?.({
        FirstName: nextState.FirstName,
        LastName: nextState.LastName,
        CompanyName: nextState.CompanyName,
        CompanyCode: nextState.CompanyCode,
        GSTNumber: nextState.GSTNumber,
        Address: nextState.Address,
        City: nextState.City,
        State: nextState.State,
        Country: nextState.Country,
        ZIPcode: nextState.ZIPcode,
        hasPassword: Boolean(nextState.password),
      })
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load your profile information.'
      )
    } finally {
      setLoading(false)
    }
  }, [updateUser])

  useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  const hasChanges = useMemo(() => {
    const editableKeys: Array<keyof ProfileFormState> = [
      'FirstName',
      'LastName',
      'password',
      'CompanyCode',
      'GSTNumber',
      'Address',
      'City',
      'State',
      'Country',
      'ZIPcode',
    ]
    return editableKeys.some((key) => form[key] !== initialForm[key])
  }, [form, initialForm])

  const handleFieldChange = (field: keyof ProfileFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (success) setSuccess(null)
    if (error) setError(null)
  }

  const handleReset = () => {
    setForm(initialForm)
    setError(null)
    setSuccess(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const passwordChanged = form.password !== initialForm.password
    const trimmedPassword = form.password.trim()
    if (passwordChanged && trimmedPassword.length > 0 && (trimmedPassword.length < 6 || trimmedPassword.length > 50)) {
      setError('Password must be between 6 and 50 characters.')
      return
    }
    if (passwordChanged && trimmedPassword.length === 0) {
      setError('Password cannot be empty. Leave it unchanged or enter at least 6 characters.')
      return
    }

    setSaving(true)
    try {
      // EmailID and CompanyName are immutable and intentionally not editable/updated
      const payload: Record<string, string> = {
        FirstName: form.FirstName.trim(),
        LastName: form.LastName.trim(),
        CompanyCode: form.CompanyCode.trim(),
        GSTNumber: form.GSTNumber.trim(),
        Address: form.Address.trim(),
        City: form.City.trim(),
        State: form.State.trim(),
        Country: form.Country.trim(),
        ZIPcode: form.ZIPcode.trim(),
      }

      if (passwordChanged && trimmedPassword.length > 0) {
        payload.password = trimmedPassword
      }

      const response = await axios.put(API_ENDPOINTS.users.profile, payload, {
        headers: getAPI_HEADER(),
      })

      const updated = response.data?.user ?? response.data?.data
      if (updated && typeof updated === 'object') {
        const synced = mapRecordToForm(updated, user)
        setForm(synced)
        setInitialForm(synced)
        updateUser?.({
          FirstName: synced.FirstName,
          LastName: synced.LastName,
          CompanyName: synced.CompanyName,
          CompanyCode: synced.CompanyCode,
          GSTNumber: synced.GSTNumber,
          Address: synced.Address,
          City: synced.City,
          State: synced.State,
          Country: synced.Country,
          ZIPcode: synced.ZIPcode,
          hasPassword: Boolean(synced.password),
        })
      } else {
        setInitialForm(form)
      }

      setSuccess(response.data?.message || 'Profile updated successfully.')
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to update profile. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const completion = useMemo(() => getProfileCompletion(form), [form])
  const fullName = [form.FirstName, form.LastName].filter(Boolean).join(' ') || form.username || 'User Profile'
  const initials = (form.FirstName?.[0] || form.username?.[0] || 'U').toUpperCase()
  const memberSince = form.created_at
    ? new Date(form.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

  return (
    <div className="mx-auto w-full max-w-5xl pb-8 space-y-6">
      {/* Header Banner */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#031f30] via-[#07364a] to-[#0c6471] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#10B981] to-[#0680A6] text-2xl font-black text-white shadow-md ring-2 ring-white/20">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-100">
                  <ShieldCheck className="h-3 w-3" />
                  {formatRoleBadge(form.Usertype)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {String(form.activestatus) === '1' ? 'Active Account' : 'Inactive'}
                </span>
              </div>
              <h1 className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">
                {fullName}
              </h1>
              <p className="mt-1 truncate text-xs text-slate-300">
                {form.EmailID || '—'} {form.CompanyName ? `• ${form.CompanyName}` : ''} • Member since {memberSince}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2 min-w-[165px]">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                <span>Profile Completion</span>
                <span className="text-emerald-300 font-extrabold">{completion.percentage}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#38bdf8] transition-all duration-300"
                  style={{ width: `${completion.percentage}%` }}
                />
              </div>
              <div className="mt-1 text-[10px] text-slate-300">
                {completion.completed} of {completion.total} fields completed
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadProfile()}
              disabled={loading || saving}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      {/* Feedback Alerts */}
      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs sm:text-sm font-medium text-rose-800 shadow-xs">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-xs sm:text-sm font-medium text-emerald-800 shadow-xs">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          <span>{success}</span>
        </div>
      )}

      {/* Profile Form */}
      {loading && !form.EmailID ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-16 text-center shadow-sm">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#0680A6] border-t-transparent" />
          <p className="mt-3 text-sm font-bold text-slate-700">Loading profile details...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Account & Identity */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
            <div className="mb-6 pb-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#0680A6] block mb-1">
                  Account &amp; Credentials
                </span>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <UserIcon className="h-5 w-5 text-[#0680A6]" />
                  Personal &amp; Security Information
                </h2>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
                <Lock className="h-3 w-3 text-slate-400" />
                Email &amp; Company Name are locked
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* First Name */}
              <div>
                <label htmlFor="profile-first-name" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  First Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-first-name"
                    type="text"
                    value={form.FirstName}
                    onChange={(e) => handleFieldChange('FirstName', e.target.value)}
                    placeholder="Enter first name"
                    disabled={saving}
                    maxLength={100}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                  />
                </div>
              </div>

              {/* Last Name */}
              <div>
                <label htmlFor="profile-last-name" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Last Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-last-name"
                    type="text"
                    value={form.LastName}
                    onChange={(e) => handleFieldChange('LastName', e.target.value)}
                    placeholder="Enter last name"
                    disabled={saving}
                    maxLength={100}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                  />
                </div>
              </div>

              {/* EmailID (Locked / Cannot be updated) */}
              <div>
                <label htmlFor="profile-email" className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  <span>Email ID</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold normal-case text-slate-400">
                    <Lock className="w-3 h-3" /> Read-only
                  </span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-email"
                    type="email"
                    value={form.EmailID}
                    readOnly
                    disabled
                    className="w-full pl-10 pr-10 py-3 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed outline-none"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Primary email cannot be changed.
                </p>
              </div>

              {/* Password (Updatable) */}
              <div>
                <label htmlFor="profile-password" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={(e) => handleFieldChange('password', e.target.value)}
                    placeholder="Enter new password (min 6 chars)"
                    disabled={saving}
                    maxLength={50}
                    autoComplete="new-password"
                    className="w-full pl-10 pr-11 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Update your password anytime (6–50 characters).
                </p>
              </div>
            </div>
          </section>

          {/* Section 2: Company & Tax Details */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
            <div className="mb-6 pb-4 border-b border-slate-100">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#0680A6] block mb-1">
                Organization Details
              </span>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#0680A6]" />
                Company &amp; Billing Information
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              {/* CompanyName (Locked / Cannot be updated) */}
              <div className="sm:col-span-1">
                <label htmlFor="profile-company-name" className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  <span>Company Name</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold normal-case text-slate-400">
                    <Lock className="w-3 h-3" /> Read-only
                  </span>
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-company-name"
                    type="text"
                    value={form.CompanyName}
                    readOnly
                    disabled
                    placeholder="Not assigned"
                    className="w-full pl-10 pr-10 py-3 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed outline-none"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Company name cannot be changed.
                </p>
              </div>

              {/* CompanyCode */}
              <div className="sm:col-span-1">
                <label htmlFor="profile-company-code" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Company Code
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-company-code"
                    type="text"
                    value={form.CompanyCode}
                    onChange={(e) => handleFieldChange('CompanyCode', e.target.value)}
                    placeholder="e.g. COMP-001"
                    disabled={saving}
                    maxLength={100}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                  />
                </div>
              </div>

              {/* GSTNumber */}
              <div className="sm:col-span-1">
                <label htmlFor="profile-gst" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  GST Number
                </label>
                <div className="relative">
                  <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-gst"
                    type="text"
                    value={form.GSTNumber}
                    onChange={(e) => handleFieldChange('GSTNumber', e.target.value)}
                    placeholder="e.g. 07AAACW1234F1Z5"
                    disabled={saving}
                    maxLength={50}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all uppercase"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Address Details */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
            <div className="mb-6 pb-4 border-b border-slate-100">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#0680A6] block mb-1">
                Location &amp; Correspondence
              </span>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#0680A6]" />
                Address Information
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Address */}
              <div className="sm:col-span-2">
                <label htmlFor="profile-address" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Street Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="profile-address"
                    type="text"
                    value={form.Address}
                    onChange={(e) => handleFieldChange('Address', e.target.value)}
                    placeholder="Building, street, locality"
                    disabled={saving}
                    maxLength={500}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                  />
                </div>
              </div>

              {/* City */}
              <div>
                <label htmlFor="profile-city" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  City
                </label>
                <input
                  id="profile-city"
                  type="text"
                  value={form.City}
                  onChange={(e) => handleFieldChange('City', e.target.value)}
                  placeholder="Enter city"
                  disabled={saving}
                  maxLength={100}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                />
              </div>

              {/* State */}
              <div>
                <label htmlFor="profile-state" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  State / Province
                </label>
                <input
                  id="profile-state"
                  type="text"
                  value={form.State}
                  onChange={(e) => handleFieldChange('State', e.target.value)}
                  placeholder="Enter state"
                  disabled={saving}
                  maxLength={100}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                />
              </div>

              {/* Country */}
              <div>
                <label htmlFor="profile-country" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Country
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-country"
                    type="text"
                    value={form.Country}
                    onChange={(e) => handleFieldChange('Country', e.target.value)}
                    placeholder="Enter country"
                    disabled={saving}
                    maxLength={100}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                  />
                </div>
              </div>

              {/* ZIPcode */}
              <div>
                <label htmlFor="profile-zipcode" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  ZIP / Postal Code
                </label>
                <input
                  id="profile-zipcode"
                  type="text"
                  value={form.ZIPcode}
                  onChange={(e) => handleFieldChange('ZIPcode', e.target.value)}
                  placeholder="Enter ZIP / postal code"
                  disabled={saving}
                  maxLength={30}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10 transition-all"
                />
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleReset}
                disabled={!hasChanges || saving}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs tracking-wider uppercase rounded-full transition-all duration-200 cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed w-full sm:w-auto"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Changes
              </button>

              <button
                type="submit"
                disabled={!hasChanges || saving}
                className="inline-flex items-center justify-center gap-2 h-11 px-8 bg-gradient-to-r from-[#10B981] to-[#5850EC] hover:brightness-110 active:scale-[0.98] text-white font-bold text-xs tracking-wider uppercase rounded-full shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer select-none outline-none disabled:grayscale disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
              >
                {saving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Profile</span>
                  </>
                )}
              </button>
            </div>
          </section>
        </form>
      )}
    </div>
  )
}

export default Profile
