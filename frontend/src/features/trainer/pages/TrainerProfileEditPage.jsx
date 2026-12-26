import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Plus, X, ExternalLink } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import Avatar from '../../../shared/components/Avatar'
import Button from '../../../shared/components/Button'
import Skeleton from '../../../shared/components/Skeleton'
import { Input, Select, Textarea } from '../../../shared/components/Input'
import LoadError from '../components/LoadError'

// Limits from PUT /trainers/profile and the platform plan minimums.
const MIN_PRICE = { wellness: 999, personal: 2499 }
const MAX_PRICE = 100000
const MAX_SPECIALTIES = 12
const MAX_LANGUAGES = 10
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const LANGUAGE_OPTIONS = ['English', 'Hindi', 'Malayalam', 'Tamil', 'Kannada', 'Telugu', 'Marathi', 'Bengali', 'Gujarati', 'Punjabi', 'Urdu', 'Arabic']

export default function TrainerProfileEditPage() {
  const { user } = useAuth()
  const toast = useToast()
  const isTrainer = user?.role === 'trainer' // wellness coaches sell only the Wellness plan

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [bio, setBio] = useState('')
  const [experience, setExperience] = useState('')
  const [tags, setTags] = useState([])
  const [newTag, setNewTag] = useState('')
  const [languages, setLanguages] = useState([])
  const [wellnessPrice, setWellnessPrice] = useState('')
  const [personalPrice, setPersonalPrice] = useState('')

  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const fileInputRef = useRef(null)

  const applyProfile = useCallback((data) => {
    setProfile(data)
    setBio(data.bio || '')
    setExperience(data.experience != null ? String(data.experience) : '')
    setTags(data.specialties || [])
    setLanguages(data.languagesSpoken || [])
    // rawPricing is what the coach set; pricing is what clients see (raised to the platform minimum).
    setWellnessPrice(String(data.rawPricing?.wellnessMonthly || data.pricing?.wellnessMonthly || MIN_PRICE.wellness))
    setPersonalPrice(String(data.rawPricing?.personalTrainingMonthly || data.pricing?.personalTrainingMonthly || MIN_PRICE.personal))
  }, [])

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get('/trainers/me/profile')
        if (!alive) return
        applyProfile(data.data || {})
        setLoadError(null)
      } catch (err) {
        if (alive) setLoadError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [reloadKey, applyProfile])

  // Free the preview object URL when it changes or the page closes.
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  const retry = () => {
    setLoading(true)
    setLoadError(null)
    setReloadKey(k => k + 1)
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return toast.error('Choose a JPEG, PNG or WebP image.')
    if (file.size > MAX_PHOTO_BYTES) return toast.error('The photo must be under 5 MB.')
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const addTag = () => {
    const value = newTag.replace(/,/g, ' ').trim()
    if (!value) return
    if (value.length > 40) return toast.warning('A specialty can be at most 40 characters.')
    if (tags.length >= MAX_SPECIALTIES) return toast.warning(`You can list up to ${MAX_SPECIALTIES} specialties.`)
    if (!tags.some(t => t.toLowerCase() === value.toLowerCase())) setTags(prev => [...prev, value])
    setNewTag('')
  }

  const addLanguage = (value) => {
    if (!value || languages.includes(value)) return
    if (languages.length >= MAX_LANGUAGES) return toast.warning(`You can list up to ${MAX_LANGUAGES} languages.`)
    setLanguages(prev => [...prev, value])
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setFormError('')
    const wPrice = Number(wellnessPrice)
    const pPrice = Number(personalPrice)
    const exp = experience === '' ? null : Number(experience)
    if (bio.length > 1500) return setFormError('Your bio can be at most 1500 characters.')
    if (exp !== null && (!Number.isInteger(exp) || exp < 0 || exp > 60)) return setFormError('Years of experience must be a whole number from 0 to 60.')
    if (!Number.isInteger(wPrice) || wPrice < MIN_PRICE.wellness || wPrice > MAX_PRICE) {
      return setFormError(`The Wellness price must be a whole number from ₹${MIN_PRICE.wellness.toLocaleString('en-IN')} to ₹${MAX_PRICE.toLocaleString('en-IN')}.`)
    }
    if (isTrainer && (!Number.isInteger(pPrice) || pPrice < MIN_PRICE.personal || pPrice > MAX_PRICE)) {
      return setFormError(`The Personal Training price must be a whole number from ₹${MIN_PRICE.personal.toLocaleString('en-IN')} to ₹${MAX_PRICE.toLocaleString('en-IN')}.`)
    }

    const formData = new FormData()
    formData.append('bio', bio.trim())
    if (exp !== null) formData.append('experience', String(exp))
    formData.append('wellnessPrice', String(wPrice))
    if (isTrainer) formData.append('personalPrice', String(pPrice))
    formData.append('specialties', tags.join(','))
    formData.append('languagesSpoken', languages.join(','))
    if (selectedFile) formData.append('profilePhoto', selectedFile)

    setSaving(true)
    try {
      const { data } = await apiClient.put('/trainers/profile', formData)
      if (data.trainer) applyProfile(data.trainer)
      setSelectedFile(null)
      setPreviewUrl(null)
      toast.success('Profile saved')
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto pb-20 pt-2" aria-busy="true">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto pb-20 pt-2">
        <PageHeader eyebrow="PUBLIC PROFILE" title="Coach Profile" />
        <LoadError error={loadError} onRetry={retry} title="Could not load your profile" />
      </div>
    )
  }

  const displayImage = previewUrl || profile?.profilePhoto || profile?.avatar || null
  const displayName = profile?.name || user?.name || 'Coach'

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="PUBLIC PROFILE"
        title="Coach Profile"
        callout="What clients see on your public coach page"
        action={profile?._id && (
          <Link to={`/trainers/${profile._id}`} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <ExternalLink size={13} aria-hidden="true" /> View public page
          </Link>
        )}
      />

      <form onSubmit={saveProfile} className="glass-l2 rounded-panel p-6 sm:p-8 space-y-6" noValidate>
        {formError && (
          <div role="alert" className="p-3 bg-red-50 text-status-danger border border-red-200 rounded-tile text-sm font-semibold">{formError}</div>
        )}

        {/* Photo */}
        <div className="flex items-center gap-5 border-b border-line pb-6">
          <div className="relative">
            <Avatar src={displayImage} name={displayName} size="xl" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-8 h-8 bg-ink-950 text-white rounded-full flex items-center justify-center hover:bg-black transition-colors shadow-md border border-white"
              aria-label="Choose a new profile photo"
            >
              <Camera size={14} aria-hidden="true" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink-950">{displayName}</h2>
            <p className="text-xs text-ink-500">{profile?.email || user?.email}</p>
            <p className="text-xs text-ink-500 mt-1">
              {selectedFile ? `New photo selected: ${selectedFile.name} (saved when you press Save)` : 'JPEG, PNG or WebP, under 5 MB'}
            </p>
          </div>
        </div>

        <Textarea
          label="Bio"
          rows={5}
          maxLength={1500}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          helperText={`${bio.length} / 1500`}
          placeholder="Your background, how you coach, and who you work best with"
        />

        <Input
          label="Years of coaching experience"
          type="number"
          min={0}
          max={60}
          step={1}
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          className="sm:max-w-xs"
        />

        <div className={`grid grid-cols-1 ${isTrainer ? 'sm:grid-cols-2' : ''} gap-5`}>
          <Input
            label="Wellness plan price (₹ / month)"
            type="number"
            min={MIN_PRICE.wellness}
            max={MAX_PRICE}
            step={1}
            required
            value={wellnessPrice}
            onChange={(e) => setWellnessPrice(e.target.value)}
            helperText={`At least ₹${MIN_PRICE.wellness.toLocaleString('en-IN')}`}
          />
          {isTrainer && (
            <Input
              label="Personal Training price (₹ / month)"
              type="number"
              min={MIN_PRICE.personal}
              max={MAX_PRICE}
              step={1}
              required
              value={personalPrice}
              onChange={(e) => setPersonalPrice(e.target.value)}
              helperText={`At least ₹${MIN_PRICE.personal.toLocaleString('en-IN')}. Includes live video sessions.`}
            />
          )}
        </div>
        {!isTrainer && (
          <p className="text-xs text-ink-500 -mt-3">As a wellness coach you offer the Wellness plan only (no live sessions).</p>
        )}

        <fieldset>
          <legend className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-500 mb-2">
            Specialties ({tags.length}/{MAX_SPECIALTIES})
          </legend>
          {tags.length > 0 && (
            <ul className="flex flex-wrap gap-2 mb-3">
              {tags.map(t => (
                <li key={t} className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/5 text-ink-950 rounded-pill text-xs font-semibold">
                  {t}
                  <button type="button" onClick={() => setTags(prev => prev.filter(x => x !== t))} className="text-ink-500 hover:text-ink-950" aria-label={`Remove specialty ${t}`}>
                    <X size={12} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2 items-end">
            <Input
              aria-label="New specialty"
              className="h-10"
              maxLength={40}
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }}
              placeholder="e.g. Strength training"
            />
            <Button variant="secondary" size="sm" onClick={addTag}>
              <Plus size={14} className="mr-1" aria-hidden="true" /> Add
            </Button>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-500 mb-2">
            Languages ({languages.length}/{MAX_LANGUAGES})
          </legend>
          {languages.length > 0 && (
            <ul className="flex flex-wrap gap-2 mb-3">
              {languages.map(l => (
                <li key={l} className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/5 text-ink-950 rounded-pill text-xs font-semibold">
                  {l}
                  <button type="button" onClick={() => setLanguages(prev => prev.filter(x => x !== l))} className="text-ink-500 hover:text-ink-950" aria-label={`Remove language ${l}`}>
                    <X size={12} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Select aria-label="Add a language" value="" onChange={(e) => addLanguage(e.target.value)}>
            <option value="">Add a language…</option>
            {LANGUAGE_OPTIONS.filter(l => !languages.includes(l)).map(l => <option key={l} value={l}>{l}</option>)}
          </Select>
        </fieldset>

        <div className="pt-4 border-t border-line flex justify-end">
          <Button type="submit" size="sm" loading={saving} disabled={saving}>Save Profile</Button>
        </div>
      </form>
    </div>
  )
}
