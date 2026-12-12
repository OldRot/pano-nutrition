import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Droplets,
  ImagePlus,
  LoaderCircle,
  Minus,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { FOODS, FOOD_CATEGORIES } from './data/foods'
import type { Food, FoodCategory } from './data/foods'
import { apiUrl, apiLogin, apiRegister, setAuthToken, authHeaders, type AuthUser } from './api'
import { compressImage } from './image'
import { clampGrams, defaultGrams, scaleFoodMacros, searchFoods } from './lib/foodSearch'
import { activityLabels, calculateTargets, clampTargets, energySplit, macroPercent, newId, toNumber, WATER_GLASS_ML } from './lib/nutrition'
import { formatDay, formatLongDay, lastDays, todayKey } from './storage'
import type { ActivityLevel, Goal, Macros, Meal, Profile, Sex, Suggestion, Targets } from './types'

const macroMeta = [
  { key: 'calories' as const, label: 'Kalori', unit: 'kcal', color: '#e2643c' },
  { key: 'protein' as const, label: 'Protein', unit: 'g', color: '#2d7a67' },
  { key: 'carbs' as const, label: 'Karbonhidrat', unit: 'g', color: '#d49d32' },
  { key: 'fat' as const, label: 'Yağ', unit: 'g', color: '#657b94' },
]

const defaultProfile: Profile = { sex: 'female', age: 30, height: 168, weight: 65, activity: 'moderate', goal: 'maintain' }

function MacroFields({ values, onChange, className = '' }: {
  values: Macros
  onChange: (key: keyof Macros, value: number) => void
  className?: string
}) {
  return (
    <div className={`target-fields ${className}`}>
      {macroMeta.map((meta) => (
        <label key={meta.key}>
          <span>{meta.label}</span>
          <div>
            <input
              type="number"
              min={0}
              inputMode="decimal"
              value={values[meta.key]}
              onChange={(event) => onChange(meta.key, toNumber(event.target.value))}
            />
            <small>{meta.unit}</small>
          </div>
        </label>
      ))}
    </div>
  )
}

function GoalCalculator({ targets, onApply }: { targets: Targets; onApply: (targets: Targets) => void }) {
  const [profile, setProfile] = useState<Profile>(defaultProfile)
  const [result, setResult] = useState<Targets | null>(null)
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => setProfile((current) => ({ ...current, [key]: value }))
  const calculate = () => setResult(calculateTargets(profile))
  return (
    <details className="calc-panel">
      <summary><Calculator size={16} /> Hedefini hesapla</summary>
      <p className="calc-hint">Yaş, boy, kilo ve hareket düzeyine göre Mifflin-St Jeor denklemiyle tahmini hedef.</p>
      <div className="calc-grid">
        <label><span>Cinsiyet</span><select value={profile.sex} onChange={(event) => update('sex', event.target.value as Sex)}><option value="female">Kadın</option><option value="male">Erkek</option></select></label>
        <label><span>Yaş</span><input type="number" min={15} max={100} value={profile.age} onChange={(event) => update('age', toNumber(event.target.value))} /></label>
        <label><span>Boy (cm)</span><input type="number" min={120} max={230} value={profile.height} onChange={(event) => update('height', toNumber(event.target.value))} /></label>
        <label><span>Kilo (kg)</span><input type="number" min={35} max={300} value={profile.weight} onChange={(event) => update('weight', toNumber(event.target.value))} /></label>
        <label className="wide"><span>Hareket düzeyi</span><select value={profile.activity} onChange={(event) => update('activity', event.target.value as ActivityLevel)}>{(Object.keys(activityLabels) as ActivityLevel[]).map((key) => <option key={key} value={key}>{activityLabels[key]}</option>)}</select></label>
        <label className="wide"><span>Hedef</span><select value={profile.goal} onChange={(event) => update('goal', event.target.value as Goal)}><option value="lose">Kilo vermek</option><option value="maintain">Korumak</option><option value="gain">Kilo almak</option></select></label>
      </div>
      <div className="calc-actions">
        <button type="button" className="primary-button" onClick={calculate}>Hesapla</button>
        {result && <button type="button" className="text-button" onClick={() => onApply(result)}>Hedefe uygula <Check size={16} /></button>}
      </div>
      {result && (
        <div className="setup-summary calc-result">
          {macroMeta.map((meta) => <div key={meta.key}><span>{meta.label}</span><strong>{result[meta.key]} <small>{meta.unit}</small></strong></div>)}
        </div>
      )}
      <p className="calc-hint">Mevcut hedefin: {targets.calories} kcal · {targets.protein} g protein</p>
    </details>
  )
}

export function AuthCard({ user, onAuthed, onLogout }: { user: AuthUser | null; onAuthed: (token: string, user: AuthUser) => void; onLogout: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) {
    return (
      <section className="panel">
        <p className="eyebrow">Hesap</p>
        <h2>Giriş yapıldı</h2>
        <p className="muted" style={{ marginTop: 6 }}>{user.email}</p>
        <div className="button-row" style={{ marginTop: 12 }}>
          <button className="secondary-button" type="button" onClick={() => { setAuthToken(null); onLogout() }}>Çıkış yap</button>
        </div>
      </section>
    )
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const fn = mode === 'login' ? apiLogin : apiRegister
      const res = await fn(email.trim(), password)
      setAuthToken(res.token)
      onAuthed(res.token, res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bir hata oluştu.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel">
      <p className="eyebrow">Hesap</p>
      <h2>{mode === 'login' ? 'Giriş yap' : 'Kayıt ol'}</h2>
      <form className="form-grid" onSubmit={submit}>
        <label className="field">E-posta<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="email" /></label>
        <label className="field">Şifre<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        {error && <p className="error-text">{error}</p>}
        <div className="button-row">
          <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Bekleyin…' : mode === 'login' ? 'Giriş yap' : 'Kayıt ol'}</button>
          <button className="secondary-button" type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>{mode === 'login' ? 'Hesap oluştur' : 'Zaten hesabım var'}</button>
        </div>
        <div style={{ marginTop: 8 }}>
          <a className="secondary-button" href={apiUrl('/api/auth/google')} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Google ile giriş</a>
        </div>
      </form>
    </section>
  )
}

export function Setup({ onSave }: { onSave: (targets: Targets) => void }) {
  const [targets, setTargets] = useState<Targets>({ calories: 2000, protein: 120, carbs: 230, fat: 65 })
  const [step, setStep] = useState(0)
  const presets = [
    { name: 'Dengeli', value: { calories: 2000, protein: 120, carbs: 230, fat: 65 } },
    { name: 'Protein odaklı', value: { calories: 2200, protein: 160, carbs: 210, fat: 70 } },
    { name: 'Hafif', value: { calories: 1700, protein: 110, carbs: 180, fat: 55 } },
  ]
  const update = (key: keyof Targets, value: number) => setTargets((current) => ({ ...current, [key]: value }))
  return (
    <main className="setup-shell">
      <div className="setup-brand"><span className="brand-mark"><i /><i /><i /></span><span>PANO</span></div>
      <section className="setup-card">
        <div className="setup-progress"><span style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
        {step === 0 && <>
          <span className="eyebrow">01 / 03 · GÜNLÜK HEDEF</span>
          <h1>Bugün ne kadar<br />enerji istiyorsun?</h1>
          <p>Kendine uygun hedefleri seç. Sonra istediğin zaman değiştirebilirsin.</p>
          <div className="preset-list">
            {presets.map((preset) => (
              <button key={preset.name} className={targets.calories === preset.value.calories ? 'preset selected' : 'preset'} onClick={() => setTargets(preset.value)}>
                <span>{preset.name}</span><strong>{preset.value.calories} kcal</strong>
              </button>
            ))}
          </div>
          <GoalCalculator targets={targets} onApply={setTargets} />
        </>}
        {step === 1 && <>
          <span className="eyebrow">02 / 03 · MAKRO HEDEFLERİ</span>
          <h1>Günün dağılımı<br />senin ritmine göre.</h1>
          <p>Önerilen değerlerin başlangıç noktasıdır; kendi hedeflerine göre ayarla.</p>
          <MacroFields values={targets} onChange={update} />
        </>}
        {step === 2 && <>
          <span className="eyebrow">03 / 03 · HAZIRSIN</span>
          <h1>Fotoğraf yeter.<br />Ya da bir cümle yaz.</h1>
          <p>“Bir paket cips yedim” de. Pano kalan hakkını günlük tabloya işler.</p>
          <div className="setup-summary">{macroMeta.map((meta) => <div key={meta.key}><span>{meta.label}</span><strong>{targets[meta.key]} <small>{meta.unit}</small></strong></div>)}</div>
        </>}
        <div className="setup-actions">
          <button className="text-button" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft size={18} /> Geri</button>
          <button className="primary-button" onClick={() => step < 2 ? setStep(step + 1) : onSave(clampTargets(targets))}>
            {step < 2 ? <>Devam <ChevronRight size={18} /></> : <>Hedeflerimi kaydet <Check size={18} /></>}
          </button>
        </div>
      </section>
    </main>
  )
}

export function MacroBoard({ targets, consumed, remaining }: { targets: Targets; consumed: Macros; remaining: Macros }) {
  const split = energySplit(consumed)
  return (
    <section className="macro-board">
      <div className="macro-lead">
        <span>Günlük enerji</span>
        <div><strong>{consumed.calories.toLocaleString('tr-TR')}</strong><small> / {targets.calories.toLocaleString('tr-TR')} kcal</small></div>
        <div className="calorie-track"><i style={{ width: `${macroPercent(consumed.calories, targets.calories)}%` }} /></div>
        <p>{remaining.calories} kcal alanın kaldı</p>
        {consumed.calories > 0 && <p className="energy-split">P %{split.protein} · K %{split.carbs} · Y %{split.fat}</p>}
      </div>
      <div className="macro-grid">
        {macroMeta.slice(1).map((meta) => (
          <article key={meta.key} style={{ '--accent': meta.color } as CSSProperties}>
            <div className="macro-label"><span>{meta.label}</span><strong>{consumed[meta.key]}<small> / {targets[meta.key]} g</small></strong></div>
            <div className="macro-track"><i style={{ width: `${macroPercent(consumed[meta.key], targets[meta.key])}%` }} /></div>
            <p>{remaining[meta.key]} g kaldı</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function WeekStrip({ meals, selectedDate, targets, onSelect }: {
  meals: Meal[]
  selectedDate: string
  targets: Targets
  onSelect: (date: string) => void
}) {
  const days = useMemo(() => lastDays(selectedDate, 7).map((date) => {
    const total = meals.filter((meal) => meal.date === date).reduce((sum, meal) => sum + toNumber(meal.macros.calories), 0)
    return { date, total }
  }), [meals, selectedDate])
  const peak = Math.max(targets.calories, ...days.map((day) => day.total), 1)
  return (
    <section className="week-strip" aria-label="Son yedi gün">
      {days.map((day) => {
        const isToday = day.date === todayKey()
        const isSelected = day.date === selectedDate
        return (
          <button key={day.date} className={`week-day${isSelected ? ' selected' : ''}${isToday ? ' today' : ''}`} onClick={() => onSelect(day.date)} aria-label={formatLongDay(day.date)}>
            <span>{new Date(`${day.date}T12:00:00`).toLocaleDateString('tr-TR', { weekday: 'short' }).slice(0, 3)}</span>
            <i><b style={{ height: `${Math.max(4, Math.round((day.total / peak) * 100))}%` }} /></i>
            <small>{day.total > 0 ? day.total : '·'}</small>
          </button>
        )
      })}
    </section>
  )
}

export function WaterCard({ glasses, goal, onChange }: { glasses: number; goal: number; onChange: (delta: number) => void }) {
  const safeGoal = Math.max(1, goal)
  return (
    <section className="water-card">
      <div className="water-head">
        <div><span className="eyebrow">SU</span><strong>{(glasses * WATER_GLASS_ML / 1000).toFixed(2).replace('.', ',')} L <small>/ {(safeGoal * WATER_GLASS_ML / 1000).toFixed(1).replace('.', ',')} L</small></strong></div>
        <div className="water-controls">
          <button className="icon-button" onClick={() => onChange(-1)} disabled={glasses <= 0} aria-label="Bir bardak azalt"><Minus size={16} /></button>
          <button className="icon-button" onClick={() => onChange(1)} aria-label="Bir bardak ekle"><Plus size={16} /></button>
        </div>
      </div>
      <div className="water-track"><i style={{ width: `${macroPercent(glasses, safeGoal)}%` }} /></div>
      <p><Droplets size={13} /> {glasses} / {safeGoal} bardak · her bardak {WATER_GLASS_ML} ml</p>
    </section>
  )
}

export function MealList({ meals, onRemove, onEdit, isToday = true }: {
  meals: Meal[]
  onRemove: (id: string) => void
  onEdit: (meal: Meal) => void
  isToday?: boolean
}) {
  if (!meals.length) {
    return (
      <section className="empty-state">
        <span className="empty-plate"><span /></span>
        <h2>{isToday ? 'Bugün henüz bir şey yok' : 'Bu gün için kayıt yok'}</h2>
        <p>{isToday ? 'İlk yemeğini fotoğrafla ya da yaz.' : 'Başka bir güne geçebilir veya yeni kayıt ekleyebilirsin.'}</p>
      </section>
    )
  }
  return (
    <section className="meal-section">
      <div className="section-heading"><h2>Yemekler</h2><span>{meals.length} kayıt</span></div>
      <div className="meal-list">
        {meals.map((meal) => (
          <article className="meal-card" key={meal.id}>
            {meal.imageDataUrl ? <img src={meal.imageDataUrl} alt="" /> : <div className="meal-placeholder"><span /></div>}
            <div className="meal-copy">
              <div className="meal-title">
                <h3>{meal.mealName}</h3>
                {meal.confidence === 'estimated' && <span className="estimate-pill">Tahmini</span>}
              </div>
              <p>{meal.macros.calories} kcal · P {meal.macros.protein} · K {meal.macros.carbs} · Y {meal.macros.fat} g</p>
              {meal.notes && <small className="meal-note">{meal.notes}</small>}
              {meal.items.length > 0 && (
                <details>
                  <summary>İçerik ({meal.items.length})</summary>
                  {meal.items.map((item, index) => <span key={`${meal.id}-${index}`} className="meal-item">{item.name} · {Math.round(item.grams)} g</span>)}
                </details>
              )}
              {meal.sources.length > 0 && (
                <details>
                  <summary>Kaynaklar</summary>
                  {meal.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.name} ↗</a>)}
                </details>
              )}
            </div>
            <div className="meal-actions">
              <button className="delete-button" onClick={() => onEdit(meal)} aria-label="Yemeği düzenle"><Pencil size={16} /></button>
              <button className="delete-button" onClick={() => onRemove(meal.id)} aria-label="Yemeği sil"><Trash2 size={17} /></button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export function SuggestionBoard({ suggestions, remaining }: { suggestions: Suggestion[]; remaining: Macros }) {
  return (
    <section className="suggestion-board">
      <div className="section-heading"><div><span className="eyebrow">SIRADAKİ ÖĞÜN</span><h2>Kalanına uyan seçenekler</h2></div><Sparkles size={21} /></div>
      {suggestions.length ? (
        <div className="suggestion-list">
          {suggestions.map((suggestion, index) => (
            <article key={suggestion.name}>
              <span className="suggestion-index">0{index + 1}</span>
              <div>
                <h3>{suggestion.name}</h3>
                <p>{suggestion.description}</p>
                <small>{suggestion.macros.calories} kcal · {suggestion.macros.protein} g protein</small>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="suggestion-loading">Kalan makrolarına göre seçenekler hazırlanıyor…</div>}
      <p className="health-note">Genel beslenme takibidir; tıbbi tavsiye yerine geçmez. Kalan: {remaining.calories} kcal.</p>
    </section>
  )
}

export function SettingsView({ targets, waterGoal, mealCount, onSave, onSaveWaterGoal, onClear, onExport, onImport, storageInfo, authUser, onAuthAuthed, onAuthLogout }: {
  targets: Targets
  waterGoal: number
  mealCount: number
  onSave: (targets: Targets) => void
  onSaveWaterGoal: (goal: number) => void
  onClear: () => void
  onExport: () => void
  onImport: (file: File) => void
  storageInfo: { usedMb: number; quotaMb: number } | null
  authUser: AuthUser | null
  onAuthAuthed: (token: string, user: AuthUser) => void
  onAuthLogout: () => void
}) {
  const [draft, setDraft] = useState(targets)
  const [goalDraft, setGoalDraft] = useState(waterGoal)
  const [saved, setSaved] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') || 'light')
  const update = (key: keyof Targets, value: number) => setDraft((current) => ({ ...current, [key]: value }))
  const save = () => {
    onSave(clampTargets(draft))
    onSaveWaterGoal(Math.round(Math.min(20, Math.max(1, goalDraft))))
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }
  function toggleTheme(next: 'light' | 'dark') {
    document.documentElement.classList.add('theme-animating')
    window.setTimeout(() => document.documentElement.classList.remove('theme-animating'), 420)
    setTheme(next)
    document.documentElement.setAttribute('data-theme', next)
    localStorage.setItem('pano.theme', next)
  }
  return (
    <section className="settings-view">
      <AuthCard user={authUser} onAuthed={onAuthAuthed} onLogout={onAuthLogout} />
      <div className="settings-block">
        <span className="eyebrow">GÖRÜNÜM</span>
        <h2>Tema</h2>
        <div className="theme-toggle">
          <button className={theme === 'light' ? 'active' : ''} onClick={() => toggleTheme('light')}><Sun size={16} /> Açık</button>
          <button className={theme === 'dark' ? 'active' : ''} onClick={() => toggleTheme('dark')}><Moon size={16} /> Koyu</button>
        </div>
      </div>
      <div className="settings-block">
        <span className="eyebrow">GÜNLÜK HEDEFLERİN</span>
        <h2>Takip ölçeğini ayarla.</h2>
        <p>Değişiklikler yalnızca bu cihazda saklanır ve hemen uygulanır.</p>
        <MacroFields values={draft} onChange={update} className="settings-fields" />
        <GoalCalculator targets={draft} onApply={setDraft} />
        <div className="target-fields settings-fields">
          <label><span>Su hedefi</span><div><input type="number" min={1} max={20} value={goalDraft} onChange={(event) => setGoalDraft(toNumber(event.target.value))} /><small>bardak</small></div></label>
        </div>
        <button className="primary-button full" onClick={save}>{saved ? <>Kaydedildi <Check size={18} /></> : 'Değişiklikleri kaydet'}</button>
      </div>
      <div className="settings-block">
      <div className="data-card">
        <div><strong>Yerel kayıtların</strong><span>{mealCount} yemek kaydı{storageInfo ? ` · ${storageInfo.usedMb} MB / ${storageInfo.quotaMb} MB` : ''}</span></div>
        <button className="danger-button" onClick={() => confirm('Tüm yemek geçmişi ve su kayıtları silinsin mi?') && onClear()}>Geçmişi temizle</button>
      </div>
      <div className="data-card">
        <div><strong>Yedekleme</strong><span>Tüm verini JSON olarak taşı</span></div>
        <div className="backup-actions">
          <button className="ghost-button" onClick={onExport}><Download size={15} /> Yedek al</button>
          <label className="ghost-button"><Upload size={15} /> Geri yükle<input type="file" accept="application/json,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) onImport(file); event.target.value = '' }} /></label>
        </div>
      </div>
      <div className="settings-note"><strong>Gizlilik</strong><p>Kayıtlar bu tarayıcıda saklanır. Analiz için gönderilen fotoğraf sunucuda kalıcı olarak tutulmaz.</p></div>
      </div>
    </section>
  )
}

type LibraryEntry = { key: string; food: Food; grams: number }

const round1 = (value: number) => Math.round(value * 10) / 10

function categoryLabel(category: FoodCategory): string {
  return FOOD_CATEGORIES.find((item) => item.key === category)?.label ?? category
}

function FoodLibrary({ date, onSave }: { date: string; onSave: (meal: Meal) => void }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<FoodCategory | 'all'>('all')
  const [selected, setSelected] = useState<Food | null>(null)
  const [grams, setGrams] = useState(100)
  const [cart, setCart] = useState<LibraryEntry[]>([])
  const [notice, setNotice] = useState('')

  const results = useMemo(() => searchFoods(FOODS, query, category), [query, category])
  const selectedMacros = useMemo(() => (selected ? scaleFoodMacros(selected, clampGrams(grams)) : null), [selected, grams])
  const totals = useMemo(() => cart.reduce((sum, entry) => {
    const macros = scaleFoodMacros(entry.food, entry.grams)
    return {
      calories: sum.calories + macros.calories,
      protein: sum.protein + macros.protein,
      carbs: sum.carbs + macros.carbs,
      fat: sum.fat + macros.fat,
    }
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 }), [cart])

  function chooseFood(food: Food) {
    setSelected(food)
    setGrams(defaultGrams(food))
    setNotice('')
  }

  function addSelected() {
    if (!selected) return
    const safeGrams = clampGrams(grams)
    setCart((current) => [...current, { key: newId(), food: selected, grams: safeGrams }])
    setNotice(`${selected.name} öğüne eklendi.`)
    setSelected(null)
  }

  function saveMeal() {
    if (!cart.length) return
    const macros: Macros = {
      calories: Math.round(totals.calories),
      protein: round1(totals.protein),
      carbs: round1(totals.carbs),
      fat: round1(totals.fat),
    }
    const names = cart.map((entry) => entry.food.name)
    const mealName = names.length <= 2 ? names.join(' + ') : `${names.slice(0, 2).join(' + ')} + ${names.length - 2} malzeme`
    const sources = cart
      .map((entry) => entry.food.source)
      .filter((source, index, all) => all.findIndex((item) => item.name === source.name && item.url === source.url) === index)
    onSave({
      id: newId(),
      date,
      createdAt: new Date().toISOString(),
      mealName,
      macros,
      items: cart.map((entry) => ({ name: entry.food.name, grams: entry.grams, confidence: entry.food.confidence })),
      confidence: cart.every((entry) => entry.food.confidence === 'exact') ? 'exact' : 'estimated',
      notes: 'Besin kütüphanesinden eklendi.',
      sources,
    })
  }

  return (
    <div className="food-library">
      {selected ? (
        <div className="food-detail">
          <button className="text-button food-back" onClick={() => setSelected(null)}><ArrowLeft size={15} /> Listeye dön</button>
          <div className="food-detail-head">
            <div>
              <span className="eyebrow">{categoryLabel(selected.category)}</span>
              <h3>{selected.name}</h3>
            </div>
            {selected.confidence === 'estimated' && <span className="estimate-pill">Tahmini</span>}
          </div>
          <p className="food-portion-label">Porsiyon</p>
          <div className="portion-chips">
            {selected.portions.map((portion) => (
              <button
                key={`${selected.id}-${portion.label}`}
                className={grams === portion.grams ? 'active' : ''}
                onClick={() => setGrams(portion.grams)}
              >
                <span>{portion.label}</span>
                <small>{portion.grams} g</small>
              </button>
            ))}
            <button className={!selected.portions.some((portion) => portion.grams === grams) ? 'active' : ''} onClick={() => setGrams(100)}>
              <span>100 g</span>
              <small>ölçü</small>
            </button>
          </div>
          <label className="gram-field">
            <span>Miktar</span>
            <div>
              <input
                type="number"
                inputMode="decimal"
                min={1}
                max={5000}
                value={grams === 0 ? '' : grams}
                onChange={(event) => setGrams(toNumber(event.target.value))}
                onBlur={() => setGrams(clampGrams(grams))}
              />
              <small>g</small>
            </div>
          </label>
          {selectedMacros && (
            <div className="food-macro-preview">
              <div><span>Kalori</span><strong>{selectedMacros.calories} <small>kcal</small></strong></div>
              <div><span>Protein</span><strong>{selectedMacros.protein} <small>g</small></strong></div>
              <div><span>Karb.</span><strong>{selectedMacros.carbs} <small>g</small></strong></div>
              <div><span>Yağ</span><strong>{selectedMacros.fat} <small>g</small></strong></div>
            </div>
          )}
          <button className="primary-button full" onClick={addSelected}><Plus size={19} /> Öğüne ekle</button>
          <p className="composer-hint">Değerler 100 g başına USDA/tahmini verilerden ölçeklenir.</p>
        </div>
      ) : (
        <>
          <div className="library-search">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Besin ara: tavuk, yoğurt, simit..."
              aria-label="Besin ara"
            />
            {query && <button onClick={() => setQuery('')} aria-label="Aramayı temizle"><X size={15} /></button>}
          </div>
          <div className="category-chips">
            <button className={category === 'all' ? 'active' : ''} onClick={() => setCategory('all')}>Tümü</button>
            {FOOD_CATEGORIES.map((item) => (
              <button key={item.key} className={category === item.key ? 'active' : ''} onClick={() => setCategory(item.key)}>{item.label}</button>
            ))}
          </div>
          <div className="food-list">
            {results.map((food) => (
              <button className="food-row" key={food.id} onClick={() => chooseFood(food)}>
                <div>
                  <strong>{food.name}</strong>
                  <small>{food.per100g.calories} kcal / 100 g · {categoryLabel(food.category)}</small>
                </div>
                <ChevronRight size={18} />
              </button>
            ))}
            {!results.length && (
              <div className="library-empty">
                <p>Sonuç bulunamadı.</p>
                <small>Adı farklı yazmayı dene ya da kategori seç.</small>
              </div>
            )}
          </div>
          {notice && <p className="library-notice" role="status">{notice}</p>}
        </>
      )}

      {cart.length > 0 && (
        <div className="meal-cart">
          <div className="cart-head">
            <div><span className="eyebrow">ÖĞÜN · {cart.length} MALZEME</span><strong>{Math.round(totals.calories)} kcal</strong></div>
            <button className="text-button" onClick={() => setCart([])}>Temizle</button>
          </div>
          <div className="cart-items">
            {cart.map((entry) => {
              const macros = scaleFoodMacros(entry.food, entry.grams)
              return (
                <div className="cart-row" key={entry.key}>
                  <div><strong>{entry.food.name}</strong><small>{entry.grams} g · {macros.calories} kcal · P {macros.protein} · K {macros.carbs} · Y {macros.fat}</small></div>
                  <button className="delete-button" onClick={() => setCart((current) => current.filter((item) => item.key !== entry.key))} aria-label={`${entry.food.name} malzemesini çıkar`}><Trash2 size={16} /></button>
                </div>
              )
            })}
          </div>
          <p className="cart-macros">P {round1(totals.protein)} g · K {round1(totals.carbs)} g · Y {round1(totals.fat)} g</p>
          <button className="primary-button full" onClick={saveMeal}><Check size={19} /> Öğünü kaydet</button>
        </div>
      )}
    </div>
  )
}

type ComposerProps = {
  date: string
  recent: Meal[]
  onClose: () => void
  onSave: (meal: Meal) => void
  onQuickAdd: (meal: Meal) => void
}

export function MealComposer({ date, recent, onClose, onSave, onQuickAdd }: ComposerProps) {
  const [mode, setMode] = useState<'analyze' | 'manual' | 'library'>('analyze')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<string>()
  const [preview, setPreview] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [manual, setManual] = useState<{ name: string; macros: Macros }>({ name: '', macros: { calories: 0, protein: 0, carbs: 0, fat: 0 } })

  async function pickFile(file?: File) {
    if (!file) return
    setPreview(URL.createObjectURL(file))
    setError('')
    try {
      setImage(await compressImage(file))
    } catch {
      setError('Fotoğraf okunamadı. Başka bir fotoğraf dene.')
    }
  }

  async function analyze() {
    if (!description.trim() && !image) { setError('Bir fotoğraf seç ya da ne yediğini yaz.'); return }
    setLoading(true); setError('')
    try {
      const response = await fetch(apiUrl('/api/analyze'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ description, imageDataUrl: image }),
      })
      if (!response.ok) throw new Error('Analiz edilemedi')
      const data = await response.json()
      const meal: Meal = {
        id: newId(),
        date,
        createdAt: new Date().toISOString(),
        mealName: data.mealName || 'Yemek',
        description,
        imageDataUrl: image,
        macros: clampTargets(data.macros),
        items: Array.isArray(data.items) ? data.items.map((item: { name?: string; grams?: number; confidence?: string }) => ({ name: String(item.name ?? 'Malzeme'), grams: toNumber(item.grams), confidence: String(item.confidence ?? 'low') })) : [],
        confidence: data.confidence === 'exact' ? 'exact' : 'estimated',
        notes: data.notes || data.warning,
        sources: Array.isArray(data.sources) ? data.sources : [],
      }
      onSave(meal)
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) setError('İnternet bağlantısı yok. “Manuel gir” sekmesinden kaydedebilirsin.')
      else if (err instanceof TypeError) setError('Sunucuya ulaşılamadı. Bağlantını kontrol et veya “Manuel gir” ile kaydet.')
      else setError(err instanceof Error ? err.message : 'Analiz edilemedi. Tekrar dene.')
      setLoading(false)
    }
  }

  function saveManual() {
    if (!manual.name.trim()) { setError('Yemeğe bir isim ver.'); return }
    const macros = clampTargets(manual.macros)
    if (!macros.calories && !macros.protein && !macros.carbs && !macros.fat) { setError('En az bir makro değeri gir.'); return }
    onSave({
      id: newId(),
      date,
      createdAt: new Date().toISOString(),
      mealName: manual.name.trim(),
      macros,
      items: [],
      confidence: 'exact',
      notes: 'Manuel girildi.',
      sources: [],
    })
  }

  return (
    <div className="modal-backdrop">
      <section className="meal-composer">
        <div className="composer-head">
          <div><span className="eyebrow">YENİ KAYIT · {formatLongDay(date).toLocaleUpperCase('tr-TR')}</span><h2>Ne yedin?</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Kapat"><X size={21} /></button>
        </div>
        <div className="mode-switch three">
          <button className={mode === 'analyze' ? 'active' : ''} onClick={() => { setMode('analyze'); setError('') }}><Sparkles size={15} /> Analiz</button>
          <button className={mode === 'library' ? 'active' : ''} onClick={() => { setMode('library'); setError('') }}><BookOpen size={15} /> Kütüphane</button>
          <button className={mode === 'manual' ? 'active' : ''} onClick={() => { setMode('manual'); setError('') }}><Pencil size={15} /> Manuel</button>
        </div>
        {mode === 'analyze' && (
          <>
            <label className={preview ? 'photo-drop has-image' : 'photo-drop'}>
              {preview ? <img src={preview} alt="Yemek" /> : <><ImagePlus size={28} /><strong>Fotoğraf ekle</strong><span>veya kamerayla çek</span></>}
              <input type="file" accept="image/*" capture="environment" onChange={(event) => pickFile(event.target.files?.[0])} />
              {preview && <span className="change-photo">Fotoğrafı değiştir</span>}
            </label>
            <label className="note-field">
              <span>Notun <small>(isteğe bağlı)</small></span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Mesela yarısını yedim, 1 paket cips..." rows={3} />
            </label>
            {error && <p className="form-error">{error}</p>}
            <button className="primary-button full" onClick={analyze} disabled={loading}>
              {loading ? <><LoaderCircle className="spin" size={19} /> Analiz ediliyor</> : <><Sparkles size={19} /> Analiz et ve ekle</>}
            </button>
            <p className="composer-hint">Kesin bulunamayan değerler “tahmini” olarak işaretlenir; ekledikten sonra düzenleyebilirsin.</p>
          </>
        )}
        {mode === 'manual' && (
          <div className="manual-form">
            <label className="manual-name"><span>Yemek adı</span><input value={manual.name} onChange={(event) => setManual((current) => ({ ...current, name: event.target.value }))} placeholder="Mesela ev yapımı mercimek çorbası" /></label>
            <MacroFields values={manual.macros} onChange={(key, value) => setManual((current) => ({ ...current, macros: { ...current.macros, [key]: value } }))} />
            {error && <p className="form-error">{error}</p>}
            <button className="primary-button full" onClick={saveManual}><Check size={19} /> Kaydet</button>
          </div>
        )}
        {/* Kütüphane sekmesi değiştirilince seçimler kaybolmasın diye monte kalır. */}
        <div style={{ display: mode === 'library' ? undefined : 'none' }}>
          <FoodLibrary date={date} onSave={onSave} />
        </div>
        {recent.length > 0 && mode !== 'library' && (
          <div className="quick-add">
            <span className="eyebrow">TEKRAR EKLE</span>
            <div className="quick-add-list">
              {recent.map((meal) => (
                <button key={meal.id} onClick={() => onQuickAdd(meal)}>
                  <strong>{meal.mealName}</strong>
                  <small>{meal.macros.calories} kcal</small>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export function MealEditor({ meal, onClose, onSave }: { meal: Meal; onClose: () => void; onSave: (meal: Meal) => void }) {
  const [name, setName] = useState(meal.mealName)
  const [date, setDate] = useState(meal.date)
  const [macros, setMacros] = useState<Macros>(meal.macros)
  const update = (key: keyof Macros, value: number) => setMacros((current) => ({ ...current, [key]: value }))
  const save = () => {
    if (!name.trim()) return
    onSave({ ...meal, mealName: name.trim(), date, macros: clampTargets(macros) })
  }
  return (
    <div className="modal-backdrop">
      <section className="meal-composer editor">
        <div className="composer-head">
          <div><span className="eyebrow">KAYDI DÜZENLE</span><h2>{meal.mealName}</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Kapat"><X size={21} /></button>
        </div>
        <label className="manual-name"><span>Yemek adı</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="manual-name"><span>Tarih</span><input type="date" value={date} max={todayKey()} onChange={(event) => setDate(event.target.value)} /></label>
        <MacroFields values={macros} onChange={update} />
        <button className="primary-button full" onClick={save}><Check size={19} /> Değişiklikleri kaydet</button>
      </section>
    </div>
  )
}

export function History({ meals, targets, onOpenDate }: { meals: Meal[]; targets: Targets; onOpenDate: (date: string) => void }) {
  const [month, setMonth] = useState(() => { const date = new Date(); return new Date(date.getFullYear(), date.getMonth(), 1) })
  const days = useMemo(() => {
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return Array.from({ length: count }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1))
  }, [month])
  const key = (date: Date) => date.toLocaleDateString('en-CA')
  const isCurrentMonth = month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth()
  const monthMeals = useMemo(() => meals.filter((meal) => {
    const [year, monthIndex] = meal.date.split('-').map(Number)
    return year === month.getFullYear() && monthIndex === month.getMonth() + 1
  }), [meals, month])
  const trackedDays = new Set(monthMeals.map((meal) => meal.date)).size
  const monthCalories = monthMeals.reduce((sum, meal) => sum + meal.macros.calories, 0)
  const dailyAverage = trackedDays ? Math.round(monthCalories / trackedDays) : 0
  return (
    <section className="history">
      <div className="history-month">
        <button className="icon-button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Önceki ay"><ChevronLeft size={20} /></button>
        <strong>{new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(month)}</strong>
        <button className="icon-button" disabled={isCurrentMonth} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Sonraki ay"><ChevronRight size={20} /></button>
      </div>
      <div className="calendar-grid">
        {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((day) => <span className="weekday" key={day}>{day}</span>)}
        {Array.from({ length: (days[0].getDay() + 6) % 7 }, (_, index) => <i key={`blank-${index}`} />)}
        {days.map((date) => {
          const dayMeals = meals.filter((meal) => meal.date === key(date))
          const kcal = dayMeals.reduce((sum, meal) => sum + meal.macros.calories, 0)
          const over = kcal > targets.calories
          return (
            <button className={`calendar-day${key(date) === todayKey() ? ' today' : ''}${over ? ' over' : ''}`} key={key(date)} onClick={() => onOpenDate(key(date))}>
              <span>{date.getDate()}</span>
              {dayMeals.length > 0 && <i style={{ height: `${Math.max(4, Math.min(14, kcal / 120))}px` }} />}
            </button>
          )
        })}
      </div>
      <div className="history-legend"><span><i /> Yemek kaydı var</span><small>{trackedDays} gün kayıtlı · ort. {dailyAverage} kcal</small></div>
      <div className="recent-days">
        {Object.entries(meals.reduce<Record<string, number>>((all, meal) => ({ ...all, [meal.date]: (all[meal.date] || 0) + meal.macros.calories }), {}))
          .sort((a, b) => b[0].localeCompare(a[0]))
          .slice(0, 10)
          .map(([date, kcal]) => <button key={date} onClick={() => onOpenDate(date)}><span>{formatDay(date)}</span><strong>{kcal} kcal</strong></button>)}
      </div>
    </section>
  )
}
