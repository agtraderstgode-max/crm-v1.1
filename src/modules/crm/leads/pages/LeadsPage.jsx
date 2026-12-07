import { useState, useRef, useEffect, useMemo } from 'react'
import {
  Search, Plus, MapPin, Phone, X, Save, Navigation,
  Users, Layers, Building2, Briefcase, Compass, CheckCircle2, UserCheck, Car, Store,
  MessageSquare, Clock
} from 'lucide-react'
import { cn, fmtDate } from '@/lib/utils'

// ─── Helpers ─────────────────────────────────────────────────
const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0 || !parts[0]) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

// Format comment timestamp: e.g. "25 Sept 2026, 08:30 AM • Staff 2"
export function formatCommentTimestamp(staffName = '') {
  const now = new Date()
  const dateStr = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()
  const stamp = `${dateStr}, ${timeStr}`
  return staffName ? `${stamp} • ${staffName}` : stamp
}

// Parse comments string into structured timeline array
export function parseComments(rawText = '') {
  if (!rawText || !rawText.trim()) return []
  const text = rawText.trim()
  const pattern = /\[([^\]]+)\]\s*([\s\S]*?)(?=(?:\[[^\]]+\])|$)/g
  const matches = [...text.matchAll(pattern)]
  if (matches.length > 0) {
    const list = []
    const firstMatchIndex = matches[0].index
    if (firstMatchIndex > 0) {
      const leadingText = text.slice(0, firstMatchIndex).trim()
      if (leadingText) {
        list.push({ timestamp: '', author: '', text: leadingText, isLegacy: true })
      }
    }
    for (const match of matches) {
      const header = match[1].trim()
      const commentBody = match[2].trim()
      let timestamp = header
      let author = ''
      if (header.includes('•')) {
        const [timePart, ...authorParts] = header.split('•')
        timestamp = timePart.trim()
        author = authorParts.join('•').trim()
      } else if (header.includes(' - ')) {
        const [timePart, ...authorParts] = header.split(' - ')
        timestamp = timePart.trim()
        author = authorParts.join(' - ').trim()
      }
      if (author === 'Staff 1') author = 'Vanmathi.B'
      if (author === 'Staff 2') author = 'Boopana'
      list.push({ header, timestamp, author, text: commentBody, isLegacy: false })
    }
    return list
  }
  return [{ timestamp: '', author: '', text: text, isLegacy: true }]
}

// ─── Constants ───────────────────────────────────────────────
const SOURCES = ['Tv Ad','Flex Display','Social Media','Google','Referral','Engineer','Marketing Person','Mestri','Auto','Dealer / Supplier','Walk In','Company Lead']

const REFERRAL_SUB_TABS = [
  { id: 'All', label: 'All Contacts', icon: Users },
  { id: 'Tile Layer', label: 'Tile Layers (Layer / Mestri)', icon: Layers },
  { id: 'Auto', label: 'Auto Drivers', icon: Car },
  { id: 'Dealer and Supplier', label: 'Dealers & Suppliers', icon: Store },
  { id: 'Contractor', label: 'Contractors', icon: Briefcase },
  { id: 'Architect', label: 'Engineers & Architects', icon: Compass },
  { id: 'Builder', label: 'Builders', icon: Building2 }
]
const BUILDING_SIZES = ['500+','750+','1000+','1250+','1500+','2000+','2500+']
const BUDGETS = ['Low','Medium','High']
const HOUSE_TYPES = ['New','Old','Renovation']
const CUSTOMER_TYPES = ['Owner','Builder','Contractor','Architect']
const STAGES = ['Planning','Construction Started','Flooring Stage','Immediate Requirement']
const PRIORITIES = ['High','Medium','Low']
const STATUSES_LIST = ['New Entry','Keep Tracking 2x','Keep Tracking 3x','Keep Tracking 4x','Customer Bought','Lost Customer']
export const DEFAULT_STAFF_LIST = ['Manager', 'Vanmathi.B', 'Boopana']

export function resolveStaffName(raw = '', staffRecords = []) {
  if (!raw) return ''
  const t = String(raw).trim()
  if (!t) return ''
  if (t === 'Staff 1' || t === 'STF-001') {
    const found = staffRecords.find(s => s.id === 'STF-001') || staffRecords[0]
    return found ? found.name : 'Vanmathi.B'
  }
  if (t === 'Staff 2' || t === 'STF-002') {
    const found = staffRecords.find(s => s.id === 'STF-002') || staffRecords[1]
    return found ? found.name : 'Boopana'
  }
  const match = staffRecords.find(s => s.name?.toLowerCase() === t.toLowerCase() || s.id === t)
  return match ? match.name : t
}

// Showroom coordinates (AG TRADERS, TIRUCHENGODE)
const SHOWROOM_LAT = 11.3477
const SHOWROOM_LNG = 77.9037

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2
  return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1)
}

// ─── Table constants ──────────────────────────────────────────
const FILTER_STATUSES = ['All Status','New Entry','Keep Tracking 2x','Keep Tracking 3x','Keep Tracking 4x','Customer Bought','Lost Customer']
const FILTER_SOURCES  = ['All Sources','Tv Ad','Flex Display','Social Media','Google','Referral','Engineer','Marketing Person','Mestri','Auto','Dealer / Supplier','Walk In','Company Lead']

const PRIORITY_STYLE = {
  High:   'bg-red-100 text-red-700 border-red-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low:    'bg-blue-100 text-blue-700 border-blue-200',
}
const STATUS_STYLE = {
  'New Entry':          'bg-slate-100 text-slate-600',
  'Keep Tracking 2x':  'bg-violet-100 text-violet-700',
  'Keep Tracking 3x':  'bg-violet-100 text-violet-700',
  'Keep Tracking 4x':  'bg-purple-100 text-purple-700',
  'Customer Bought':   'bg-emerald-100 text-emerald-700',
  'Lost Customer':     'bg-red-100 text-red-500',
}

const INITIAL_LEADS = [
  { id:'L001', date:'2026-07-03', name:'Aravind Kumar',        phone:'9876543210', location:'Gandhipuram',      lat:11.0172, lng:76.9561, km:0.5,  source:'Google',          size:'1500+', budget:'Medium', houseType:'New',        custType:'Owner',     stage:'Immediate',           priority:'High',   status:'New Entry',        nextDate:'2026-07-05', expectedAmt:'₹80,000',  remarks:'Wants premium wood finish tiles.' },
  { id:'L002', date:'2026-07-02', name:'Suresh Constructions', phone:'9845612307', location:'Peelamedu',        lat:11.0300, lng:77.0200, km:6.2,  source:'Engineer',        size:'2500+', budget:'High',   houseType:'New',        custType:'Builder',   stage:'Flooring Stage',      priority:'High',   status:'Keep Tracking 2x', nextDate:'2026-07-04', expectedAmt:'₹3,20,000', remarks:'Looking for imported marble.' },
  { id:'L003', date:'2026-07-01', name:'Meena Rajan',          phone:'9003344556', location:'RS Puram',         lat:11.0140, lng:76.9420, km:1.2,  source:'Walk In',         size:'750+',  budget:'Low',    houseType:'Renovation', custType:'Owner',     stage:'Planning',            priority:'Low',    status:'Lost Customer',    nextDate:'',           expectedAmt:'₹30,000',  remarks:'Price too high. Went elsewhere.' },
  { id:'L004', date:'2026-06-30', name:'Devi Architects',      phone:'9988776655', location:'Saravanampatti',   lat:11.0680, lng:77.0200, km:8.5,  source:'Social Media',    size:'2000+', budget:'High',   houseType:'New',        custType:'Architect', stage:'Construction Started', priority:'Medium', status:'Keep Tracking 3x', nextDate:'2026-07-06', expectedAmt:'₹2,10,000', remarks:'Interested in large format slabs.' },
  { id:'L005', date:'2026-06-29', name:'Karthik Homes',        phone:'9444123456', location:'Thudiyalur',       lat:11.0800, lng:76.9700, km:7.2,  source:'Tv Ad',           size:'500+',  budget:'Low',    houseType:'Renovation', custType:'Owner',     stage:'Immediate',           priority:'Medium', status:'Customer Bought',  nextDate:'',           expectedAmt:'₹22,000',  remarks:'Bought bathroom tiles set.' },
  { id:'L006', date:'2026-06-28', name:'Ibrahim Kutty',        phone:'9894002233', location:'Karumathampatti',  lat:11.0900, lng:77.1100, km:24.6, source:'Mestri',          size:'1000+', budget:'Low',    houseType:'New',        custType:'Owner',     stage:'Flooring Stage',      priority:'High',   status:'Keep Tracking 4x', nextDate:'2026-07-03', expectedAmt:'₹55,000',  remarks:'Mestri Ramu referred. Needs discount.' },
]

// ─── Reusable field components — defined OUTSIDE drawer to prevent remount on every keystroke ───
function FieldLabel({ text, required }) {
  return (
    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
      {text} {required && <span className="text-red-400">*</span>}
    </label>
  )
}
function FieldInput({ value, onChange, ...props }) {
  return (
    <input
      {...props}
      value={value}
      onChange={onChange}
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
    />
  )
}
function FieldSelect({ value, onChange, options, placeholder }) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
    >
      <option value="">{placeholder || 'Select...'}</option>
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

// ─── Name Autocomplete — searches existing leads DB ───────────
function NameAutocomplete({ value, onChange, onSelect, leads }) {
  const [open, setOpen]       = useState(false)
  const [query, setQuery]     = useState(value)
  const wrapRef               = useRef(null)

  // Sync external value changes (e.g. on form reset)
  useEffect(() => { setQuery(value) }, [value])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handler(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const suggestions = query.length >= 1
    ? leads.filter(l =>
        l.name.toLowerCase().includes(query.toLowerCase()) ||
        l.phone.includes(query)
      ).slice(0, 6)
    : []

  const handleChange = (e) => {
    const val = e.target.value
    setQuery(val)
    onChange(val)       // update form.name
    setOpen(true)
  }

  const handlePick = (lead) => {
    setQuery(lead.name)
    setOpen(false)
    onSelect(lead)      // auto-fill all fields
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        placeholder="e.g. Aravind Kumar"
        value={query}
        onChange={handleChange}
        onFocus={() => query.length >= 1 && setOpen(true)}
        autoComplete="off"
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-50 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
          {suggestions.map(lead => (
            <li
              key={lead.id}
              onMouseDown={() => handlePick(lead)}
              className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-blue-50 transition-colors"
            >
              {/* Avatar */}
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 flex-shrink-0">
                {lead.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">{lead.name}</p>
                <p className="text-xs text-slate-400 flex items-center gap-2">
                  <span className="flex items-center gap-0.5"><span>📞</span>{lead.phone}</span>
                  {lead.location && <span className="flex items-center gap-0.5"><span>📍</span>{lead.location}</span>}
                </p>
              </div>
              <span className="text-[10px] font-medium text-blue-500 bg-blue-50 rounded px-1.5 py-0.5 flex-shrink-0">Existing</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AddLeadDrawer({ open, onClose, onSave, leads, lead, contacts = [], staffList = DEFAULT_STAFF_LIST, staffRecords = [] }) {
  const today = new Date().toISOString().split('T')[0]
  const [form, setForm] = useState({
    date: today, name: '', phone: '', location: '',
    lat: '', lng: '', km: '', withinDays: '',
    source: '', referredContactId: '', referredByName: '', referredByPhone: '', referredByType: '',
    size: '', budget: '', houseType: '',
    custType: '', stage: '', expectedAmt: '', priority: 'Medium',
    status: 'New Entry', nextDate: '', remarks: '', attendedBy: '',
  })
  const [newComment, setNewComment] = useState('')

  // State for Contact Referrer Selection
  const [referredContact, setReferredContact] = useState(null)
  const [referralSubTab, setReferralSubTab] = useState('All') // 'All' | 'Tile Layer' | 'Contractor' | 'Architect' | 'Builder'
  const [contactSearch, setContactSearch] = useState('')
  const [isBrowsingList, setIsBrowsingList] = useState(false)

  // Sync editing lead details if opening in edit mode
  useEffect(() => {
    setNewComment('')
    if (lead) {
      setForm({
        id: lead.id,
        date: lead.date || today,
        name: lead.name || '',
        phone: lead.phone || '',
        location: lead.location || '',
        lat: lead.lat || '',
        lng: lead.lng || '',
        km: lead.km || '',
        withinDays: lead.withinDays || '',
        source: lead.source || '',
        referredContactId: lead.referredContactId || '',
        referredByName: lead.referredByName || '',
        referredByPhone: lead.referredByPhone || '',
        referredByType: lead.referredByType || '',
        size: lead.size || '',
        budget: lead.budget || '',
        houseType: lead.houseType || '',
        custType: lead.custType || '',
        stage: lead.stage || '',
        expectedAmt: lead.expectedAmt || '',
        priority: lead.priority || 'Medium',
        status: lead.status || 'New Entry',
        nextDate: lead.nextDate || '',
        remarks: lead.remarks || '',
        attendedBy: resolveStaffName(lead.attendedBy, staffRecords) || '',
      })

      // Resolve existing referrer contact
      if (lead.referredContactId || lead.referredByName) {
        const found = contacts.find(c =>
          (lead.referredContactId && c.id === lead.referredContactId) ||
          (lead.referredByName && c.name?.toLowerCase() === lead.referredByName?.toLowerCase())
        )
        if (found) {
          setReferredContact(found)
        } else {
          setReferredContact({
            id: lead.referredContactId || 'CNT',
            name: lead.referredByName,
            phone: lead.referredByPhone || '',
            type: lead.referredByType || 'Tile Layer'
          })
        }
        setIsBrowsingList(false)
      } else if (lead.source && lead.source.includes(' - ')) {
        const namePart = lead.source.split(' - ')[1]?.trim()
        const match = contacts.find(c => c.name?.toLowerCase() === namePart?.toLowerCase())
        if (match) {
          setReferredContact(match)
          setIsBrowsingList(false)
        } else {
          setReferredContact(null)
          setIsBrowsingList(false)
        }
      } else {
        setReferredContact(null)
        setIsBrowsingList(false)
      }
    } else {
      setForm({
        date: today, name: '', phone: '', location: '',
        lat: '', lng: '', km: '', withinDays: '',
        source: '', referredContactId: '', referredByName: '', referredByPhone: '', referredByType: '',
        size: '', budget: '', houseType: '',
        custType: '', stage: '', expectedAmt: '', priority: 'Medium',
        status: 'New Entry', nextDate: '', remarks: '', attendedBy: '',
      })
      setReferredContact(null)
      setIsBrowsingList(true)
      setContactSearch('')
    }
  }, [lead, open, contacts])

  const set = (k, v) => {
    setForm(prev => {
      const updated = { ...prev, [k]: v }
      if ((k === 'lat' || k === 'lng') && updated.lat && updated.lng) {
        updated.km = haversineKm(SHOWROOM_LAT, SHOWROOM_LNG, parseFloat(updated.lat), parseFloat(updated.lng))
      }
      return updated
    })
  }

  // Handle Source Selection with smart category defaulting
  const handleSelectSource = (s) => {
    set('source', s)
    if (s === 'Referral') {
      setReferralSubTab('All')
      if (!referredContact) setIsBrowsingList(true)
    } else if (s === 'Engineer') {
      setReferralSubTab('Architect')
      if (!referredContact) setIsBrowsingList(true)
    } else if (s === 'Mestri') {
      setReferralSubTab('Tile Layer')
      if (!referredContact) setIsBrowsingList(true)
    } else if (s === 'Auto') {
      setReferralSubTab('Auto')
      if (!referredContact) setIsBrowsingList(true)
    } else if (s === 'Dealer / Supplier' || s === 'Dealer and Supplier') {
      setReferralSubTab('Dealer and Supplier')
      if (!referredContact) setIsBrowsingList(true)
    } else {
      // Direct / Non-referral sources
      setReferredContact(null)
      setIsBrowsingList(false)
    }
  }

  // Referral Category Sub-tab counts
  const subTabCounts = useMemo(() => {
    const counts = { All: contacts.length, 'Tile Layer': 0, Auto: 0, 'Dealer and Supplier': 0, Contractor: 0, Architect: 0, Builder: 0 }
    contacts.forEach(c => {
      const t = c.type || c.category || ''
      const tLower = t.toLowerCase()
      if (t === 'Tile Layer') counts['Tile Layer']++
      else if (t === 'Contractor') counts.Contractor++
      else if (t === 'Architect') counts.Architect++
      else if (t === 'Builder') counts.Builder++
      else if (t === 'Auto' || t === 'Auto Driver' || t === 'Auto Drivers') counts.Auto++
      else if (tLower.includes('dealer') || tLower.includes('supplier')) counts['Dealer and Supplier']++
    })
    return counts
  }, [contacts])

  // Filtered Referral Contacts
  const filteredReferralContacts = useMemo(() => {
    return contacts.filter(c => {
      const t = c.type || c.category || ''
      const tLower = t.toLowerCase()
      if (referralSubTab === 'Tile Layer') {
        if (t !== 'Tile Layer') return false
      } else if (referralSubTab === 'Auto') {
        if (t !== 'Auto' && t !== 'Auto Driver' && t !== 'Auto Drivers') return false
      } else if (referralSubTab === 'Dealer and Supplier') {
        if (!tLower.includes('dealer') && !tLower.includes('supplier')) return false
      } else if (referralSubTab === 'Contractor') {
        if (t !== 'Contractor') return false
      } else if (referralSubTab === 'Architect') {
        if (t !== 'Architect') return false
      } else if (referralSubTab === 'Builder') {
        if (t !== 'Builder') return false
      }

      if (contactSearch.trim()) {
        const q = contactSearch.toLowerCase().trim()
        const matchName = c.name?.toLowerCase().includes(q)
        const matchPhone = c.phone?.replace(/\s/g, '').includes(q.replace(/\s/g, ''))
        const matchLoc = c.location?.toLowerCase().includes(q)
        const matchSpec = c.specialization?.toLowerCase().includes(q)
        if (!matchName && !matchPhone && !matchLoc && !matchSpec) return false
      }
      return true
    })
  }, [contacts, referralSubTab, contactSearch])

  const handleSave = () => {
    if (!form.name || !form.phone) return
    const toSave = { ...form }
    const baseSource = (form.source || '').split(' - ')[0]
    const referralSources = ['Referral', 'Engineer', 'Mestri', 'Auto', 'Dealer / Supplier', 'Dealer and Supplier']

    if (referredContact && referralSources.includes(baseSource)) {
      toSave.source = `${baseSource} - ${referredContact.name}`
      toSave.referredContactId = referredContact.id
      toSave.referredByName = referredContact.name
      toSave.referredByPhone = referredContact.phone
      toSave.referredByType = referredContact.type || referredContact.category || 'Tile Layer'
    } else if (!referralSources.includes(baseSource)) {
      toSave.referredContactId = ''
      toSave.referredByName = ''
      toSave.referredByPhone = ''
      toSave.referredByType = ''
    }

    // Comments persistence: un-editable history + timestamp on new entries
    if (lead && lead.id) {
      let finalRemarks = (lead.remarks || '').trim()
      if (newComment && newComment.trim()) {
        const timeHeader = formatCommentTimestamp(form.attendedBy || '')
        const newEntry = `[${timeHeader}] ${newComment.trim()}`
        finalRemarks = finalRemarks ? `${finalRemarks}\n\n${newEntry}` : newEntry
      }
      toSave.remarks = finalRemarks
    } else {
      if (form.remarks && form.remarks.trim()) {
        const timeHeader = formatCommentTimestamp(form.attendedBy || '')
        toSave.remarks = `[${timeHeader}] ${form.remarks.trim()}`
      } else {
        toSave.remarks = ''
      }
    }

    onSave(toSave)
    onClose()
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={cn('fixed inset-0 z-40 bg-black/30 backdrop-blur-sm transition-opacity duration-300', open ? 'opacity-100' : 'opacity-0 pointer-events-none')}
        onClick={onClose}
      />

      {/* Drawer */}
      <div className={cn(
        'fixed top-0 right-0 z-50 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl transition-transform duration-300 ease-in-out',
        open ? 'translate-x-0' : 'translate-x-full'
      )}>
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4 flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-800">{lead ? `Edit Enquiry / Lead: ${lead.id}` : 'Add New Enquiry / Lead'}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{lead ? 'Update lead and follow-up details' : 'Fill in customer details and enquiry info'}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Section 1 — Basic Info */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">1. Basic Information</p>

            <div>
              <FieldLabel text="First Contact Date" required />
              <FieldInput type="date" value={form.date} onChange={e => set('date', e.target.value)} />
            </div>

            <div>
              <FieldLabel text="Customer Type" required />
              <div className="flex gap-2 flex-wrap mt-1">
                {CUSTOMER_TYPES.map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => set('custType', t)}
                    className={cn(
                      'flex-1 min-w-fit rounded-lg border px-3 py-2 text-sm font-semibold transition-all whitespace-nowrap',
                      form.custType === t
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel text="Full Name" required />
              <NameAutocomplete
                value={form.name}
                onChange={val => set('name', val)}
                leads={leads}
                onSelect={lead => {
                  setForm(prev => ({
                    ...prev,
                    name: lead.name,
                    phone: lead.phone || '',
                    location: lead.location || '',
                    lat: lead.lat || '',
                    lng: lead.lng || '',
                    km: lead.km || '',
                    custType: lead.custType || prev.custType,
                    source: lead.source || prev.source,
                    size: lead.size || prev.size,
                    budget: lead.budget || prev.budget,
                    houseType: lead.houseType || prev.houseType,
                    stage: lead.stage || prev.stage,
                    expectedAmt: lead.expectedAmt || prev.expectedAmt,
                    priority: lead.priority || prev.priority
                  }))
                }}
              />
            </div>

            <div>
              <FieldLabel text="Phone Number" required />
              <FieldInput type="tel" placeholder="e.g. 9876543210" value={form.phone} onChange={e => set('phone', e.target.value)} />
            </div>
          </div>

          {/* Section 2 — Location */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">2. Location</p>

            <div>
              <FieldLabel text="Location Name / Area" />
              <FieldInput type="text" placeholder="e.g. Gandhipuram, Peelamedu..." value={form.location} onChange={e => set('location', e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel text="Latitude" />
                <FieldInput type="number" step="any" placeholder="e.g. 11.0168" value={form.lat} onChange={e => set('lat', e.target.value)} />
              </div>
              <div>
                <FieldLabel text="Longitude" />
                <FieldInput type="number" step="any" placeholder="e.g. 76.9558" value={form.lng} onChange={e => set('lng', e.target.value)} />
              </div>
            </div>

            {/* Manual KM input */}
            <div>
              <FieldLabel text="Distance from Showroom (km)" />
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder="Enter approximate km  e.g. 5.5"
                  value={form.km}
                  onChange={e => set('km', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-16 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">km</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                💡 Auto-fills when Latitude &amp; Longitude entered above. Or type approximate distance manually.
              </p>
            </div>
          </div>

          {/* Section 3 — How they know us */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">3. How Did They Know Us?</p>
            <div>
              <FieldLabel text="Source / Referred By" required />
              <div className="grid grid-cols-3 gap-2 mt-1">
                {SOURCES.map(s => {
                  const baseCurrentSource = (form.source || '').split(' - ')[0]
                  const isSelected = baseCurrentSource === s
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSelectSource(s)}
                      className={cn(
                        'rounded-lg border px-2 py-1.5 text-xs font-medium transition-all text-center flex items-center justify-center gap-1',
                        isSelected
                          ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                          : 'border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white'
                      )}
                    >
                      <span>{s}</span>
                      {['Referral', 'Engineer', 'Mestri', 'Auto', 'Dealer / Supplier', 'Dealer and Supplier'].includes(s) && (
                        <span className={cn("text-[9px] px-1 rounded-full", isSelected ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-500")}>
                          Contacts ▾
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Sub-panel: Contact Referrer Selector */}
            {['Referral', 'Engineer', 'Mestri', 'Auto', 'Dealer / Supplier', 'Dealer and Supplier'].includes((form.source || '').split(' - ')[0]) && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-3 transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-slate-800">
                      Select {form.source?.split(' - ')[0]} from CRM Contacts Directory
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-100/80 border border-blue-200 px-2 py-0.5 rounded-full">
                    {contacts.length} Contacts
                  </span>
                </div>

                {/* If referrer is selected & not currently browsing list */}
                {referredContact && !isBrowsingList ? (
                  <div className="p-3 bg-white border border-blue-200 rounded-xl shadow-2xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={cn(
                        "w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 text-white shadow-2xs",
                        referredContact.avatarColor || "bg-blue-600"
                      )}>
                        {getInitials(referredContact.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 truncate">{referredContact.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {referredContact.type || referredContact.category || 'Contact'}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">({referredContact.id})</span>
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-3 mt-0.5">
                          <span>📞 {referredContact.phone}</span>
                          {referredContact.location && <span>• 📍 {referredContact.location}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsBrowsingList(true)}
                        className="text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg transition-colors"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReferredContact(null)
                          setIsBrowsingList(true)
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                        title="Remove referrer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Contacts Browsing & Search Panel */
                  <div className="space-y-2.5">
                    {/* Sub-tabs pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                      {REFERRAL_SUB_TABS.map(tab => {
                        const Icon = tab.icon
                        const count = subTabCounts[tab.id] ?? 0
                        const isActive = referralSubTab === tab.id
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setReferralSubTab(tab.id)}
                            className={cn(
                              'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all border',
                              isActive
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            )}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{tab.label}</span>
                            <span className={cn(
                              'px-1.5 py-0.2 rounded-full text-[10px]',
                              isActive ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'
                            )}>
                              {count}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Search bar */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search contact by name, phone, or location (e.g. Arvind, Murugan, 63806...)"
                        value={contactSearch}
                        onChange={e => setContactSearch(e.target.value)}
                        className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100 text-slate-700"
                      />
                      {contactSearch && (
                        <button
                          type="button"
                          onClick={() => setContactSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {/* Contacts List */}
                    <div className="max-h-48 overflow-y-auto space-y-1 pr-1 border border-slate-200 rounded-lg bg-white p-1.5">
                      {filteredReferralContacts.length === 0 ? (
                        <div className="text-center py-5 text-xs text-slate-400">
                          No matching contacts found in CRM directory.
                        </div>
                      ) : (
                        filteredReferralContacts.map(c => {
                          const isSelected = referredContact?.id === c.id
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setReferredContact(c)
                                setIsBrowsingList(false)
                              }}
                              className={cn(
                                'w-full text-left p-2 rounded-lg border transition-all flex items-center justify-between group',
                                isSelected
                                  ? 'border-blue-500 bg-blue-50/70 text-blue-900 shadow-2xs'
                                  : 'border-slate-100 hover:border-blue-200 hover:bg-slate-50/70 bg-white'
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={cn(
                                  'w-7 h-7 rounded-full flex items-center justify-center font-bold text-[11px] flex-shrink-0 text-white',
                                  c.avatarColor || 'bg-slate-500'
                                )}>
                                  {getInitials(c.name)}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-semibold text-slate-800 group-hover:text-blue-600 transition-colors truncate">
                                      {c.name}
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.2 rounded font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                      {c.type || c.category}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">({c.id})</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                    <span>📞 {c.phone}</span>
                                    {c.location && <span>• 📍 {c.location}</span>}
                                  </div>
                                </div>
                              </div>
                              <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded opacity-80 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                Select →
                              </span>
                            </button>
                          )
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 4 — Building Details */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">4. Building Details</p>

            {/* Building Size */}
            <div>
              <FieldLabel text="Building Size (sqft)" />
              <div className="grid grid-cols-4 gap-2 mt-1">
                {BUILDING_SIZES.map(s => (
                  <button key={s} type="button" onClick={() => set('size', s)}
                    className={cn('rounded-lg border px-2 py-1.5 text-xs font-medium transition-all text-center',
                      form.size === s ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white'
                    )}>{s}</button>
                ))}
              </div>
            </div>

            {/* Type of House */}
            <div>
              <FieldLabel text="Type of House" />
              <div className="flex gap-2 mt-1">
                {HOUSE_TYPES.map(t => (
                  <button key={t} type="button" onClick={() => set('houseType', t)}
                    className={cn('flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all text-center',
                      form.houseType === t ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white'
                    )}>{t}</button>
                ))}
              </div>
            </div>

            {/* Building Stage */}
            <div>
              <FieldLabel text="Building Stage" />
              <div className="grid grid-cols-2 gap-2 mt-1">
                {STAGES.map(s => (
                  <button key={s} type="button" onClick={() => set('stage', s)}
                    className={cn('rounded-lg border px-2 py-1.5 text-xs font-medium transition-all text-center',
                      form.stage === s ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white'
                    )}>{s}</button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 5 — Budget & Priority */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">5. Budget & Priority</p>

            {/* Budget Range — visual click buttons */}
            <div>
              <FieldLabel text="Budget Range" />
              <div className="flex gap-3 mt-1">
                {[
                  { val: 'Low',    active: 'bg-blue-500 border-blue-500 text-white shadow-sm' },
                  { val: 'Medium', active: 'bg-amber-500 border-amber-500 text-white shadow-sm' },
                  { val: 'High',   active: 'bg-emerald-500 border-emerald-500 text-white shadow-sm' },
                ].map(({ val, active }) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => set('budget', val)}
                    className={cn(
                      'flex-1 rounded-lg border py-2 text-sm font-semibold transition-all',
                      form.budget === val ? active : 'border-slate-200 text-slate-500 hover:border-slate-300 bg-white'
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel text="Expected Purchase Amt" />
              <FieldInput type="text" placeholder="e.g. ₹80,000" value={form.expectedAmt} onChange={e => set('expectedAmt', e.target.value)} />
            </div>

            {/* Priority — visual radio buttons */}
            <div>
              <FieldLabel text="Priority (Chances to Buy)" required />
              <div className="flex gap-3 mt-1">
                {PRIORITIES.map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => set('priority', p)}
                    className={cn(
                      'flex-1 rounded-lg border py-2 text-sm font-semibold transition-all',
                      form.priority === p
                        ? p === 'High'   ? 'bg-red-500 border-red-500 text-white shadow-sm'
                          : p === 'Medium' ? 'bg-amber-500 border-amber-500 text-white shadow-sm'
                          :                  'bg-blue-500 border-blue-500 text-white shadow-sm'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300 bg-white'
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 6 — Status & Follow-up */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">6. Status & Follow-up</p>

            <div>
              <FieldLabel text="Current Status" />
              <div className="grid grid-cols-2 gap-2 mt-1">
                {STATUSES_LIST.map(s => (
                  <button key={s} type="button" onClick={() => set('status', s)}
                    className={cn('rounded-lg border px-2 py-1.5 text-xs font-medium transition-all text-center',
                      form.status === s ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white'
                    )}>{s}</button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Next Follow-up Date */}
              <div>
                <FieldLabel text="Next Follow-up Date" />
                <input
                  type="date"
                  value={form.nextDate}
                  onChange={e => {
                    const dateVal = e.target.value
                    let days = ''
                    if (dateVal) {
                      const diff = Math.round(
                        (new Date(dateVal) - new Date(new Date().toDateString())) / (1000 * 60 * 60 * 24)
                      )
                      days = diff >= 0 ? String(diff) : ''
                    }
                    setForm(prev => ({ ...prev, nextDate: dateVal, withinDays: days }))
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                />
              </div>

              {/* Within Days */}
              <div>
                <FieldLabel text="Within Days (approximate)" />
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="365"
                    placeholder="e.g. 3"
                    value={form.withinDays}
                    onChange={e => {
                      const days = e.target.value
                      let dateVal = ''
                      if (days !== '' && !isNaN(days)) {
                        const d = new Date()
                        d.setDate(d.getDate() + parseInt(days))
                        dateVal = d.toISOString().split('T')[0]
                      }
                      setForm(prev => ({ ...prev, withinDays: days, nextDate: dateVal }))
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-14 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">days</span>
                </div>
              </div>
            </div>

            {/* Live preview */}
            {form.nextDate && (
              <div className="flex items-center gap-3 rounded-lg bg-blue-50 border border-blue-200 px-4 py-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 flex-shrink-0">
                  <span className="text-xs font-bold text-blue-700">
                    {form.withinDays || '?'}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-blue-800">
                    Follow-up in {form.withinDays || '?'} day{form.withinDays !== '1' ? 's' : ''}
                  </p>
                  <p className="text-[11px] text-blue-500">
                    {new Date(form.nextDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Section 7 — Attended By */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <FieldLabel text="Lead Attended By" />
            <div className="flex flex-wrap gap-2 mt-1">
              {(staffList || DEFAULT_STAFF_LIST).map(staff => (
                <button
                  key={staff}
                  type="button"
                  onClick={() => set('attendedBy', form.attendedBy === staff ? '' : staff)}
                  className={cn(
                    'rounded-lg border px-4 py-2 text-sm font-semibold transition-all',
                    form.attendedBy === staff
                      ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700'
                  )}
                >
                  {staff}
                </button>
              ))}
            </div>
          </div>

          {/* Section 8 — Comments & Follow-up History */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  {lead ? 'Comments & Follow-up History' : 'Comments / Notes'}
                </span>
              </div>
            </div>

            {lead && (
              <div className="space-y-2">
                {(() => {
                  const commentsList = parseComments(lead.remarks || '')
                  if (commentsList.length === 0) {
                    return (
                      <p className="text-xs text-slate-400 italic bg-white border border-slate-200/80 rounded-lg p-3">
                        No previous comments recorded for this customer.
                      </p>
                    )
                  }
                  return (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {commentsList.map((c, idx) => (
                        <div key={idx} className="bg-white border border-slate-200 rounded-lg p-3 shadow-xs space-y-1">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {c.timestamp ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  {c.timestamp}
                                </span>
                              ) : (
                                <span className="font-semibold text-slate-500 text-[11px]">Initial Note</span>
                              )}
                              {c.author && (
                                <span className="font-semibold text-violet-700 bg-violet-50 border border-violet-100 px-2 py-0.5 rounded text-[11px]">
                                  {c.author}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-sm font-medium text-slate-800 leading-relaxed whitespace-pre-wrap pt-0.5">
                            {c.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>
            )}

            {lead ? (
              <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>+ Add New Follow-up Comment</span>
                  <span className="text-[11px] text-slate-400 font-normal">
                    Attended by: <strong className="text-slate-600">{form.attendedBy || 'Current Staff'}</strong>
                  </span>
                </label>
                <textarea
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  rows={3}
                  placeholder="Type new follow-up response, customer update, or discussion notes..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all resize-none shadow-xs"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <textarea
                  value={form.remarks}
                  onChange={e => set('remarks', e.target.value)}
                  rows={3}
                  placeholder="Any initial details about the customer or enquiry..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all resize-none"
                />
              </div>
            )}
          </div>

        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 flex-shrink-0">
          <button onClick={onClose} className="flex-1 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!form.name || !form.phone}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            <Save className="h-4 w-4" /> Save Lead
          </button>
        </div>
      </div>
    </>
  )
}

// ─── Lead Comments History & Quick-Add Modal ───────────────────
function LeadCommentsModal({ lead, onClose, onUpdateLead, staffList = DEFAULT_STAFF_LIST, staffRecords = [] }) {
  const [newNote, setNewNote] = useState('')
  const [attendedStaff, setAttendedStaff] = useState(() => resolveStaffName(lead?.attendedBy, staffRecords) || (staffList && staffList[1]) || 'Vanmathi.B')
  const [saving, setSaving] = useState(false)

  if (!lead) return null

  const commentsList = parseComments(lead.remarks || '')

  const handleAddComment = async (e) => {
    e?.preventDefault()
    if (!newNote.trim() || saving) return

    setSaving(true)
    const timeHeader = formatCommentTimestamp(attendedStaff)
    const newEntry = `[${timeHeader}] ${newNote.trim()}`
    const existing = (lead.remarks || '').trim()
    const updatedRemarks = existing ? `${existing}\n\n${newEntry}` : newEntry

    const updatedLead = {
      ...lead,
      remarks: updatedRemarks,
      attendedBy: attendedStaff || lead.attendedBy
    }

    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedLead)
      })
      const saved = await res.json()
      onUpdateLead(saved)
      setNewNote('')
    } catch (err) {
      console.error('Error saving comment:', err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold text-sm flex-shrink-0">
              {lead.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-800 leading-tight">{lead.name}</h3>
                <span className="text-[10px] font-semibold text-violet-700 bg-violet-100/80 px-2 py-0.5 rounded-full">
                  {lead.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                <span>📞 {lead.phone}</span>
                {lead.location && <span>• 📍 {lead.location}</span>}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body: Comments Timeline */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
              Follow-up Comments Trail ({commentsList.length})
            </span>
          </div>

          {commentsList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-400 text-xs italic">
              No comments recorded yet. Add the first follow-up note below.
            </div>
          ) : (
            <div className="space-y-2">
              {commentsList.map((c, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {c.timestamp ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {c.timestamp}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-500">Initial Note</span>
                      )}
                      {c.author && (
                        <span className="text-[11px] font-semibold text-violet-700 bg-violet-50 border border-violet-200/80 px-2 py-0.5 rounded-md">
                          {c.author}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap leading-relaxed pt-0.5">
                    {c.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer: Add New Comment Form */}
        <form onSubmit={handleAddComment} className="border-t border-slate-200 bg-white p-4 space-y-2.5 flex-shrink-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <Plus className="w-3.5 h-3.5 text-blue-600" /> Add Follow-up Comment
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500 font-medium">By:</span>
              <select
                value={attendedStaff}
                onChange={e => setAttendedStaff(e.target.value)}
                className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {(staffList || DEFAULT_STAFF_LIST).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            rows={2}
            placeholder="Type follow-up note, customer reply, or action item..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all resize-none shadow-xs"
          />

          <div className="flex items-center justify-end pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={!newNote.trim() || saving}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Add Comment'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Leads Page ───────────────────────────────────────────────
export function LeadsPage() {
  const [leads, setLeads] = useState([])
  const [contacts, setContacts] = useState([])
  const [staffMembers, setStaffMembers] = useState([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('All Status')
  const [activeTab, setActiveTab] = useState('active')
  const [sortField, setSortField] = useState(null)
  const [sortOrder, setSortOrder] = useState(null)
  const [filterSource, setFilterSource] = useState('All Sources')
  const [loading, setLoading] = useState(true)
  const [selectedLead, setSelectedLead] = useState(null)
  const [viewingCommentsLead, setViewingCommentsLead] = useState(null)

  const handleUpdateLeadFromModal = (updatedLead) => {
    setLeads(prev => prev.map(l => l.id === updatedLead.id ? updatedLead : l))
    setViewingCommentsLead(updatedLead)
  }

  // Fetch leads, contacts and staff from backend
  useEffect(() => {
    fetch('/api/leads')
      .then(res => res.json())
      .then(data => {
        setLeads(Array.isArray(data) ? data : [])
        setLoading(false)
      })
      .catch(err => {
        console.error("Error fetching leads:", err)
        setLoading(false)
      })

    fetch('/api/contacts')
      .then(res => res.json())
      .then(data => setContacts(Array.isArray(data) ? data : []))
      .catch(err => console.warn("Error fetching contacts:", err))

    fetch('/api/staff')
      .then(res => res.json())
      .then(data => setStaffMembers(Array.isArray(data) ? data : []))
      .catch(err => console.warn("Error fetching staff:", err))
  }, [])

  const staffList = useMemo(() => {
    const activeStaff = (staffMembers || [])
      .filter(s => s.status !== 'Inactive')
      .map(s => s.name)
      .filter(Boolean)
    return Array.from(new Set(['Manager', ...activeStaff, 'Vanmathi.B', 'Boopana']))
  }, [staffMembers])

  const handleSave = (lead) => {
    if (lead.id) {
      // Edit mode: PUT update
      fetch(`/api/leads/${lead.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead)
      })
        .then(res => res.json())
        .then(updatedLead => {
          setLeads(prev => prev.map(l => l.id === lead.id ? updatedLead : l))
          setSelectedLead(null)
        })
        .catch(err => console.error("Error updating lead:", err))
    } else {
      // Create mode: POST insert
      fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead)
      })
        .then(res => res.json())
        .then(savedLead => {
          setLeads(prev => [savedLead, ...prev])
        })
        .catch(err => console.error("Error saving new lead:", err))
    }
  }

  const handleSort = (field) => {
    if (sortField === field) {
      if (sortOrder === 'asc') setSortOrder('desc')
      else {
        setSortField(null)
        setSortOrder(null)
      }
    } else {
      setSortField(field)
      setSortOrder('asc')
    }
  }

  // Tab-level filter
  const ACTIVE_STATUSES = ['New Entry', 'Keep Tracking 2x', 'Keep Tracking 3x', 'Keep Tracking 4x']
  const tabFiltered = leads.filter(l => {
    if (activeTab === 'active') return ACTIVE_STATUSES.includes(l.status)
    if (activeTab === 'won')    return l.status === 'Customer Bought'
    if (activeTab === 'lost')   return l.status === 'Lost Customer'
    return true // 'all'
  })

  const filtered = tabFiltered.filter(l => {
    const q = search.toLowerCase()
    const matchSearch = l.name.toLowerCase().includes(q) || l.phone.includes(q) || (l.location || '').toLowerCase().includes(q)
    const matchStatus = filterStatus === 'All Status' || l.status === filterStatus
    const matchSource = filterSource === 'All Sources'
      || l.source === filterSource
      || (l.source && l.source.startsWith(`${filterSource} -`))
      || (filterSource === 'Referral' && (l.referredByName || l.referredContactId))
    return matchSearch && matchStatus && matchSource
  })

  const sortedLeads = [...filtered].sort((a, b) => {
    if (!sortField || !sortOrder) return 0

    let valA = a[sortField]
    let valB = b[sortField]

    if (sortField === 'km') {
      valA = a.km !== '' && !isNaN(a.km) ? parseFloat(a.km) : 999999
      valB = b.km !== '' && !isNaN(b.km) ? parseFloat(b.km) : 999999
    }
    else if (sortField === 'withinDays') {
      valA = a.withinDays !== '' && !isNaN(a.withinDays) ? parseInt(a.withinDays) : 999999
      valB = b.withinDays !== '' && !isNaN(b.withinDays) ? parseInt(b.withinDays) : 999999
    }
    else if (sortField === 'priority') {
      const pmap = { High: 3, Medium: 2, Low: 1 }
      valA = pmap[a.priority] || 0
      valB = pmap[b.priority] || 0
    }
    else {
      valA = (valA || '').toString().toLowerCase()
      valB = (valB || '').toString().toLowerCase()
    }

    if (valA < valB) return sortOrder === 'asc' ? -1 : 1
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1
    return 0
  })

  const ACTIVE_STATUSES_COUNT = ['New Entry', 'Keep Tracking 2x', 'Keep Tracking 3x', 'Keep Tracking 4x']
  const counts = {
    total:  leads.length,
    active: leads.filter(l => ACTIVE_STATUSES_COUNT.includes(l.status)).length,
    won:    leads.filter(l => l.status === 'Customer Bought').length,
    lost:   leads.filter(l => l.status === 'Lost Customer').length,
  }

  return (
    <>
      <AddLeadDrawer
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setSelectedLead(null); }}
        onSave={handleSave}
        leads={leads}
        lead={selectedLead}
        contacts={contacts}
        staffList={staffList}
        staffRecords={staffMembers}
      />

      {viewingCommentsLead && (
        <LeadCommentsModal
          lead={viewingCommentsLead}
          onClose={() => setViewingCommentsLead(null)}
          onUpdateLead={handleUpdateLeadFromModal}
          staffList={staffList}
          staffRecords={staffMembers}
        />
      )}

      <div className="space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center gap-4">
          {/* Add Lead button — LEFT side */}
          <button
            onClick={() => { setSelectedLead(null); setDrawerOpen(true); }}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shadow-sm flex-shrink-0"
          >
            <Plus className="h-4 w-4" /> Add Enquiry / Lead
          </button>

          <div>
            <h1 className="text-xl font-bold text-slate-800">Enquiry - Lead</h1>
            <p className="text-sm text-slate-500">Track every enquiry from first contact to close</p>
          </div>
        </div>

        {/* ── Filter Tabs ── */}
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
          {[
            { key: 'active', label: 'Active', val: counts.active, activeClass: 'bg-white text-blue-700 shadow-sm',   inactiveClass: 'text-slate-500 hover:text-blue-600'  },
            { key: 'won',    label: 'Won',    val: counts.won,    activeClass: 'bg-white text-emerald-700 shadow-sm', inactiveClass: 'text-slate-500 hover:text-emerald-600' },
            { key: 'lost',   label: 'Lost',   val: counts.lost,   activeClass: 'bg-white text-red-600 shadow-sm',    inactiveClass: 'text-slate-500 hover:text-red-500'   },
            { key: 'all',    label: 'Total',  val: counts.total,  activeClass: 'bg-white text-slate-800 shadow-sm',  inactiveClass: 'text-slate-500 hover:text-slate-700' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setFilterStatus('All Status') }}
              className={cn(
                'rounded-lg px-4 py-1.5 text-xs font-semibold transition-all',
                activeTab === tab.key ? tab.activeClass : tab.inactiveClass
              )}
            >
              {tab.label}
              <span className={cn(
                'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                activeTab === tab.key
                  ? tab.key === 'active' ? 'bg-blue-100 text-blue-700'
                    : tab.key === 'won' ? 'bg-emerald-100 text-emerald-700'
                    : tab.key === 'lost' ? 'bg-red-100 text-red-600'
                    : 'bg-slate-200 text-slate-600'
                  : 'bg-slate-200 text-slate-500'
              )}>
                {tab.val}
              </span>
            </button>
          ))}
        </div>

        {/* ── Filters ── */}
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 flex-1 min-w-52 shadow-sm">
            <Search className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <input
              type="text"
              placeholder="Search name, phone, location..."
              className="flex-1 text-sm outline-none text-slate-600 placeholder:text-slate-400"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm outline-none"
            value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          >
            {FILTER_STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>
          <select
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm outline-none"
            value={filterSource} onChange={e => setFilterSource(e.target.value)}
          >
            {FILTER_SOURCES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>

        {/* ── Table ── */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
          <table className="w-full text-sm min-w-[960px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {[
                  { label: 'Lead ID', field: 'id' },
                  { label: 'Date', field: 'date' },
                  { label: 'Customer', field: 'name' },
                  { label: 'Comments / Notes', field: 'remarks' },
                  { label: 'Next Follow-up', field: 'nextDate' },
                  { label: 'Within Days', field: 'withinDays' },
                  { label: 'Location / KM', field: 'km' },
                  { label: 'Source', field: null },
                  { label: 'Building', field: null },
                  { label: 'Priority', field: 'priority' },
                  { label: 'Status', field: 'status' },
                  { label: 'Attended By', field: null },
                  { label: '', field: null }
                ].map(h => {
                  if (!h.field) {
                    return (
                      <th key={h.label} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                        {h.label}
                      </th>
                    )
                  }
                  const isCurrent = sortField === h.field
                  return (
                    <th
                      key={h.label}
                      onClick={() => handleSort(h.field)}
                      className={cn(
                        "px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap cursor-pointer hover:bg-slate-100 hover:text-slate-800 transition-colors select-none",
                        h.field === 'withinDays' ? 'text-center' : 'text-left'
                      )}
                    >
                      <div className={cn("flex items-center gap-1", h.field === 'withinDays' && "justify-center")}>
                        <span>{h.label}</span>
                        <span className="text-[10px] text-slate-400">
                          {isCurrent ? (sortOrder === 'asc' ? '▲' : '▼') : '⇅'}
                        </span>
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedLeads.map(lead => (
                <tr key={lead.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{lead.id}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{fmtDate(lead.date)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700 flex-shrink-0">
                        {lead.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">{lead.name}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-0.5">
                          <Phone className="h-2.5 w-2.5" />{lead.phone}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Comments / Notes — Immediately after Customer */}
                  <td className="px-4 py-3 min-w-[280px] max-w-[400px]">
                    {(() => {
                      const commentsList = parseComments(lead.remarks || '')
                      if (commentsList.length === 0) {
                        return (
                          <button
                            type="button"
                            onClick={() => setViewingCommentsLead(lead)}
                            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-blue-600 transition-colors py-1 group"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-500" />
                            <span className="italic">Add first comment</span>
                          </button>
                        )
                      }
                      return (
                        <div 
                          onClick={() => setViewingCommentsLead(lead)}
                          className="group cursor-pointer rounded-lg p-2 -m-1.5 hover:bg-blue-50/50 transition-all border border-transparent hover:border-blue-100 space-y-2 max-h-56 overflow-y-auto"
                          title="Click to add new comment or manage notes"
                        >
                          {commentsList.map((c, idx) => (
                            <div key={idx} className={cn("space-y-0.5", idx > 0 && "pt-1.5 border-t border-slate-100")}>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {c.timestamp ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 rounded">
                                    <Clock className="w-2.5 h-2.5 text-slate-400" />
                                    {c.timestamp}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                    Initial Note
                                  </span>
                                )}
                                {c.author && (
                                  <span className="inline-flex items-center text-[10px] font-semibold text-violet-700 bg-violet-50 border border-violet-200/80 px-1.5 py-0.5 rounded">
                                    {c.author}
                                  </span>
                                )}
                              </div>
                              <p className="text-[13px] font-medium text-slate-800 leading-snug break-words">
                                {c.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )
                    })()}
                  </td>
                  
                  {/* Next Follow-up Date */}
                  <td className="px-4 py-3 text-xs text-slate-600 font-semibold whitespace-nowrap">
                    {lead.nextDate ? fmtDate(lead.nextDate) : <span className="text-slate-300">—</span>}
                  </td>

                  {/* Within Days — live calculated from today */}
                  <td className="px-4 py-3 text-xs text-center whitespace-nowrap">
                    {lead.nextDate ? (() => {
                      const [y, m, d] = lead.nextDate.split('-').map(Number)
                      const next = new Date(y, m - 1, d)
                      const today = new Date()
                      today.setHours(0, 0, 0, 0)
                      const diff = Math.round((next - today) / (1000 * 60 * 60 * 24))

                      if (diff < 0) {
                        // Overdue — red
                        return (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 border border-red-300 px-2.5 py-0.5 text-xs font-bold text-red-700">
                            🔴 {diff} days
                          </span>
                        )
                      } else if (diff === 0) {
                        // Due today — amber
                        return (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                            🟡 Today
                          </span>
                        )
                      } else if (diff === 1) {
                        return (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-xs font-bold text-orange-600">
                            +{diff} day
                          </span>
                        )
                      } else {
                        // Upcoming — blue
                        return (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-blue-50 border border-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                            +{diff} days
                          </span>
                        )
                      }
                    })() : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <p className="flex items-center gap-1 text-slate-600 text-xs">
                      <MapPin className="h-3 w-3 text-slate-400 flex-shrink-0" />{lead.location}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 pl-4">{lead.km} km from showroom</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {lead.referredByName ? (
                      <div className="space-y-0.5">
                        <span className="font-semibold text-blue-700 flex items-center gap-1">
                          <Users className="w-3 h-3 text-blue-500 flex-shrink-0" />
                          {lead.source?.split(' - ')[0] || 'Referral'}
                        </span>
                        <div className="flex items-center gap-1 text-[11px] text-slate-600">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0"></span>
                          <span className="truncate max-w-[130px] font-medium" title={`${lead.referredByName} (${lead.referredByType || 'Contact'}${lead.referredByPhone ? ' • ' + lead.referredByPhone : ''})`}>
                            {lead.referredByName}
                          </span>
                        </div>
                        {lead.referredByType && (
                          <span className="text-[10px] text-slate-400 block truncate max-w-[120px]">
                            {lead.referredByType}
                          </span>
                        )}
                      </div>
                    ) : lead.source && lead.source.includes(' - ') ? (
                      <div className="space-y-0.5">
                        <span className="font-semibold text-blue-700 flex items-center gap-1">
                          <Users className="w-3 h-3 text-blue-500 flex-shrink-0" />
                          {lead.source.split(' - ')[0]}
                        </span>
                        <span className="text-[11px] text-slate-600 block truncate max-w-[130px]" title={lead.source.split(' - ')[1]}>
                          {lead.source.split(' - ')[1]}
                        </span>
                      </div>
                    ) : (
                      lead.source
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-medium text-slate-700">{lead.size} sqft</p>
                    <p className="text-[11px] text-slate-400">{lead.houseType} · {lead.budget}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', PRIORITY_STYLE[lead.priority])}>
                      {lead.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap', STATUS_STYLE[lead.status] || 'bg-slate-100 text-slate-500')}>
                      {lead.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {lead.attendedBy ? (
                      <span className="inline-block rounded-full bg-violet-100 text-violet-700 border border-violet-200 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
                        {resolveStaffName(lead.attendedBy, staffMembers)}
                      </span>
                    ) : (
                      <span className="text-slate-300 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => {
                        setSelectedLead(lead)
                        setDrawerOpen(true)
                      }}
                      className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">Loading Enquiry &amp; Leads...</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">No leads found matching filters.</div>
          ) : null}
        </div>
      </div>
    </>
  )
}
