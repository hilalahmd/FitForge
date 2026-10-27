import { useState, useEffect, useRef } from 'react'
import { Camera, Plus, X, Upload, Check } from 'lucide-react'
import API from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function TrainerProfileEditPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [bio, setBio] = useState('')
  const [tags, setTags] = useState([])
  const [newTag, setNewTag] = useState('')
  const [wellnessPrice, setWellnessPrice] = useState('')
  const [personalPrice, setPersonalPrice] = useState('')
  const [languages, setLanguages] = useState([])
  
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  
  const fileInputRef = useRef(null)

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        const res = await fetch(`${API}/trainers/me/profile`, {
          credentials: 'include'
        })
        if (!res.ok) {
          if (res.status === 404) return
          throw new Error('Failed to load profile')
        }
        const data = await res.json()

        setBio(data.bio || '')
        setTags(data.specialties || [])
        setLanguages(data.languagesSpoken || [])
        setWellnessPrice(data.pricing?.wellnessMonthly || '')
        setPersonalPrice(data.pricing?.personalTrainingMonthly || '')
        setProfilePhotoUrl(data.profilePhoto || '')
      } catch (err) {
        setMessage(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [])

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setSelectedFile(file)
      setPreviewUrl(URL.createObjectURL(file))
    }
  }

  const saveProfile = async () => {
    try {
      setSaving(true)
      
      const formData = new FormData()
      formData.append('bio', bio)
      formData.append('wellnessPrice', wellnessPrice)
      formData.append('personalPrice', personalPrice)
      formData.append('specialties', tags.join(','))
      formData.append('languagesSpoken', languages.join(','))
      
      if (selectedFile) {
        formData.append('profilePhoto', selectedFile)
      }

      const res = await fetch(`${API}/trainers/profile`, {
        method: 'PUT',
        credentials: 'include',
        body: formData
      })
      if (!res.ok) throw new Error('Failed to save profile')
      setMessage('Profile saved successfully')
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-24 text-center text-xs text-ink-500 font-semibold">
        Loading coach profile...
      </div>
    )
  }

  const displayImage = previewUrl || profilePhotoUrl || user?.avatar || null

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="PUBLIC ROSTER LISTING"
        title="Trainer Profile"
        callout="Configure bio, specialty tags, pricing tiers & profile photography"
        action={<MetaCorner section="PUBLIC CARD" counter="PREVIEW" />}
      />

      {message && (
        <div className="flex items-center gap-2 p-3 rounded-tile bg-white/80 border border-black/10 text-xs font-semibold text-ink-950">
          <Check size={14} />
          <span>{message}</span>
        </div>
      )}

      <div className="glass-l2 rounded-panel p-6 sm:p-8 space-y-6">
        {/* Photo Upload */}
        <div className="flex items-center gap-5 border-b border-line pb-6">
          <div className="relative">
            <div className="w-20 h-20 bg-ink-950 text-white flex items-center justify-center text-2xl font-bold font-display rounded-full border border-black/10 overflow-hidden shrink-0">
              {displayImage ? (
                <img src={displayImage} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0) || 'U'
              )}
            </div>
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-7 h-7 bg-ink-950 text-white rounded-full flex items-center justify-center hover:bg-black transition-colors shadow-md border border-white"
              title="Upload New Photo"
              aria-label="Upload New Photo"
            >
              <Camera size={13} />
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept="image/jpeg, image/png, image/webp" 
              className="hidden" 
            />
          </div>
          <div>
            <h3 className="text-base font-bold text-ink-950">{user?.name || 'Trainer Name'}</h3>
            <p className="text-xs text-ink-500">{user?.email || 'trainer@example.com'}</p>
            <p className="text-[11px] text-ink-300 mt-1">Click camera badge to update portrait (under 5MB)</p>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Biography & Coaching Philosophy</label>
            <textarea
              rows={4}
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder="Outline your athletic credentials, training style, and coaching methodology..."
              className="w-full p-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="eyebrow block mb-1 text-ink-700">Wellness Plan Price (₹/mo)</label>
              <input
                type="number"
                value={wellnessPrice}
                onChange={e => setWellnessPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
              />
            </div>
            <div>
              <label className="eyebrow block mb-1 text-ink-700">Personal Training Price (₹/mo)</label>
              <input
                type="number"
                value={personalPrice}
                onChange={e => setPersonalPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
              />
            </div>
          </div>

          <div>
            <label className="eyebrow block mb-2 text-ink-700">Specialties</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {tags.map(t => (
                <span key={t} className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/5 text-ink-950 rounded-full text-xs font-semibold">
                  {t}
                  <button onClick={() => setTags(prev => prev.filter(x => x !== t))} className="text-ink-400 hover:text-ink-950"><X size={12} /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newTag}
                onChange={e => setNewTag(e.target.value)}
                placeholder="Add specialty (e.g. Strength Training, Calisthenics)..."
                className="flex-1 h-10 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => { if (newTag.trim()) { setTags(prev => [...prev, newTag.trim()]); setNewTag('') } }}
                className="btn-secondary text-xs px-4"
              >
                <Plus size={14} className="mr-1 inline" /> Add
              </button>
            </div>
          </div>

          <div>
            <label className="eyebrow block mb-2 text-ink-700">Languages Spoken</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {languages.map(l => (
                <span key={l} className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/5 text-ink-950 rounded-full text-xs font-semibold">
                  {l}
                  <button onClick={() => setLanguages(prev => prev.filter(x => x !== l))} className="text-ink-400 hover:text-ink-950"><X size={12} /></button>
                </span>
              ))}
            </div>
            <select
              onChange={e => {
                if (e.target.value && !languages.includes(e.target.value)) {
                  setLanguages(prev => [...prev, e.target.value])
                }
                e.target.value = ''
              }}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              <option value="">Select language to add...</option>
              {['English', 'Malayalam', 'Hindi', 'Tamil', 'Kannada', 'Telugu'].map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-line flex justify-end">
            <button
              onClick={saveProfile}
              disabled={saving}
              className="btn-primary text-xs py-2 px-5"
            >
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
