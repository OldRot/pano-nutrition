import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Home, Plus, Settings, Settings2 } from 'lucide-react'
import {
  History,
  MacroBoard,
  MealComposer,
  MealEditor,
  MealList,
  SettingsView,
  Setup,
  SuggestionBoard,
  WaterCard,
  WeekStrip,
} from './components'
import { apiUrl, apiMe, setAuthToken, apiGetMeData, apiPutMeData, type AuthUser } from './api'
import { emptyMacros, clampTargets, copyMeal, recentMeals, remainingMacros, sumMacros } from './lib/nutrition'
import {
  addDays,
  exportData,
  formatDay,
  importData,
  loadMeals,
  loadTargets,
  loadWater,
  loadWaterGoal,
  saveMeals,
  saveTargets,
  saveWater,
  saveWaterGoal,
  storageUsage,
  todayKey,
} from './storage'
import type { Meal, Suggestion, Targets, WaterLog } from './types'

const fallbackSuggestions: Suggestion[] = [
  { name: 'Yoğurt, muz ve ceviz', description: '1 kase sade yoğurt + 1 muz + 1 yemek kaşığı ceviz', macros: { calories: 330, protein: 16, carbs: 48, fat: 10 } },
  { name: 'Tavuklu bulgur pilavı', description: '150 g pişmiş tavuk + 150 g bulgur pilavı + yeşillik', macros: { calories: 590, protein: 45, carbs: 72, fat: 12 } },
  { name: 'Ton balığı salata', description: '1 kase ton balığı salata + 1 dilim tam buğday ekmek', macros: { calories: 430, protein: 32, carbs: 38, fat: 13 } },
]

type Toast = { id: number; message: string; tone: 'info' | 'error' | 'warn' }

export default function App() {
  const [targets, setTargets] = useState<Targets | null>(() => {
    const stored = loadTargets()
    return stored ? clampTargets(stored) : null
  })
  const [meals, setMeals] = useState<Meal[]>(() => loadMeals())
  const [water, setWater] = useState<WaterLog>(() => loadWater())
  const [waterGoal, setWaterGoal] = useState(() => loadWaterGoal())
  const [tab, setTab] = useState<'today' | 'history' | 'settings'>('today')
  const [selectedDate, setSelectedDate] = useState(todayKey())
  const [composerOpen, setComposerOpen] = useState(false)
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [toast, setToast] = useState<Toast | null>(null)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [storageInfo, setStorageInfo] = useState<{ usedMb: number; quotaMb: number } | null>(null)
  const todayRef = useRef(todayKey())

  const todayMeals = useMemo(() => meals.filter((meal) => meal.date === selectedDate), [meals, selectedDate])
  const consumed = useMemo(() => sumMacros(todayMeals), [todayMeals])
  const remaining = useMemo(() => targets ? remainingMacros(targets, consumed) : { ...emptyMacros }, [targets, consumed])
  const waterGlasses = water[selectedDate] ?? 0
  const recentNames = useMemo(() => meals.slice(-10).map((meal) => meal.mealName), [meals])

  useEffect(() => { saveWater(water) }, [water])

  useEffect(() => {
    if (!targets) return
    const result = saveMeals(meals)
    if (!result.ok) notify('Kayıtlar cihazda saklanamadı. Fotoğrafları kaldırıp tekrar deneyin.', 'error')
    else if (result.strippedImages) notify(`Depolama doldu; ${result.strippedImages} eski fotoğraf kaldırıldı (kayıtlar korundu).`, 'warn')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meals])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3800)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Suggestion request is debounced; typing a meal should not fire a request per keystroke.
  useEffect(() => {
    if (!targets) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(apiUrl('/api/suggest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ remaining, recentMeals: recentNames }),
      })
        .then((response) => response.ok ? response.json() : Promise.reject(new Error('suggest failed')))
        .then((data) => setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : fallbackSuggestions))
        .catch(() => { if (!controller.signal.aborted) setSuggestions(fallbackSuggestions) })
    }, 500)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [targets, remaining, recentNames])

  // iOS home-screen shortcuts + Google OAuth token
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const wantsHistory = params.get('tab') === 'history'
    const wantsMeal = params.get('add') === 'meal'
    const authToken = params.get('auth_token')
    if (wantsHistory || wantsMeal || authToken) {
      queueMicrotask(() => {
        if (wantsHistory) setTab('history')
        if (wantsMeal) setComposerOpen(true)
        if (authToken) {
          setAuthToken(authToken)
          apiMe().then((u) => setAuthUser(u)).catch(() => setAuthUser(null))
        }
      })
    }
    if (params.toString()) window.history.replaceState({}, '', window.location.pathname)
  }, [])

  useEffect(() => {
    apiMe().then(setAuthUser).catch(() => setAuthUser(null))
  }, [])

  useEffect(() => {
    if (!authUser) return
    let cancelled = false
    apiGetMeData().then((data) => {
      if (cancelled) return
      const hasServer = (Array.isArray(data.meals) && data.meals.length > 0) || data.targets != null || (data.water && typeof data.water === 'object' && Object.keys(data.water).length > 0)
      if (hasServer) {
        if (data.targets) setTargets(clampTargets(data.targets as Targets))
        if (Array.isArray(data.meals)) setMeals(data.meals as Meal[])
        if (data.water && typeof data.water === 'object') setWater(data.water as WaterLog)
        if (typeof data.waterGoal === 'number') setWaterGoal(Math.min(20, Math.max(1, data.waterGoal)))
      } else {
        apiPutMeData({ targets: targets ?? undefined, meals, water, waterGoal }).catch(() => {})
      }
    }).catch(() => {})
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser])

  // auto-push when logged in
  useEffect(() => {
    if (!authUser) return
    const t = window.setTimeout(() => {
      apiPutMeData({ targets: targets ?? undefined, meals, water, waterGoal }).catch(() => {})
    }, 1000)
    return () => window.clearTimeout(t)
  }, [authUser, targets, meals, water, waterGoal])

  // Uygulama gece açık kalırsa seçili günü yeni güne taşı.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = todayKey()
      if (now === todayRef.current) return
      const previous = todayRef.current
      todayRef.current = now
      setSelectedDate((current) => current === previous ? now : current)
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (tab !== 'settings') return
    storageUsage().then(setStorageInfo)
  }, [tab])

  function notify(message: string, tone: Toast['tone'] = 'info') {
    setToast({ id: Date.now(), message, tone })
  }

  function addMeal(meal: Meal) {
    setMeals((current) => [...current, meal])
    setComposerOpen(false)
    notify(`${meal.mealName} eklendi.`, 'info')
  }

  function quickAdd(meal: Meal) {
    const copy = copyMeal(meal, selectedDate)
    setMeals((current) => [...current, copy])
    setComposerOpen(false)
    notify(`${meal.mealName} tekrar eklendi.`, 'info')
  }

  function updateMeal(next: Meal) {
    setMeals((current) => current.map((meal) => meal.id === next.id ? next : meal))
    setEditingMeal(null)
    notify('Kayıt güncellendi.', 'info')
  }

  function removeMeal(id: string) {
    const removed = meals.find((meal) => meal.id === id)
    setMeals((current) => current.filter((meal) => meal.id !== id))
    if (removed) notify(`${removed.mealName} silindi.`, 'warn')
  }

  function saveNewTargets(next: Targets) {
    const safe = clampTargets(next)
    saveTargets(safe)
    setTargets(safe)
  }

  function changeWater(delta: number) {
    setWater((current) => {
      const next = Math.max(0, Math.min(40, (current[selectedDate] ?? 0) + delta))
      return { ...current, [selectedDate]: next }
    })
  }

  function exportBackup() {
    const blob = new Blob([exportData({ targets, meals, water, waterGoal })], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `pano-yedek-${todayKey()}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify('Yedek dosyası indirildi.', 'info')
  }

  async function importBackup(file: File) {
    const result = importData(await file.text())
    if (!result.ok) { notify(result.error, 'error'); return }
    if (result.targets) {
      const safe = clampTargets(result.targets)
      saveTargets(safe)
      setTargets(safe)
    }
    setMeals(result.meals)
    setWater(result.water)
    saveWaterGoal(result.waterGoal)
    setWaterGoal(result.waterGoal)
    notify(`${result.meals.length} kayıt geri yüklendi.`, 'info')
  }

  function clearHistory() {
    setMeals([])
    setWater({})
    saveMeals([])
    saveWater({})
    notify('Yemek ve su geçmişi temizlendi.', 'warn')
  }

  if (!targets) return <Setup onSave={saveNewTargets} />

  const recent = recentMeals(meals)
  const title = tab === 'today' ? 'Günün dengesi' : tab === 'history' ? 'Geçmiş' : 'Hedefler'

  return (
    <div className="app-shell">
      <header className="topbar">
        <div><span className="eyebrow">PANO</span><h1>{title}</h1></div>
        {tab !== 'settings' && <button className="icon-button" onClick={() => setTab('settings')} aria-label="Hedefleri düzenle"><Settings2 size={20} /></button>}
      </header>

      {tab === 'today' && <>
        <section className="date-strip">
          <button className="icon-button" onClick={() => setSelectedDate(addDays(selectedDate, -1))} aria-label="Önceki gün"><ChevronLeft size={20} /></button>
          <div><strong>{selectedDate === todayKey() ? 'Bugün' : formatDay(selectedDate)}</strong><span>{formatDay(selectedDate)}</span></div>
          <button className="icon-button" onClick={() => setSelectedDate(addDays(selectedDate, 1))} disabled={selectedDate >= todayKey()} aria-label="Sonraki gün"><ChevronRight size={20} /></button>
        </section>
        <WeekStrip meals={meals} selectedDate={selectedDate} targets={targets} onSelect={setSelectedDate} />
        <MacroBoard targets={targets} consumed={consumed} remaining={remaining} />
        <WaterCard glasses={waterGlasses} goal={waterGoal} onChange={changeWater} />
        <MealList meals={todayMeals} onRemove={removeMeal} onEdit={setEditingMeal} isToday={selectedDate === todayKey()} />
        <SuggestionBoard suggestions={suggestions} remaining={remaining} />
      </>}

      {tab === 'history' && <History meals={meals} targets={targets} onOpenDate={(date) => { setSelectedDate(date); setTab('today') }} />}
      {tab === 'settings' && (
        <SettingsView
          targets={targets}
          waterGoal={waterGoal}
          mealCount={meals.length}
          onSave={saveNewTargets}
          onSaveWaterGoal={setWaterGoal}
          onClear={clearHistory}
          onExport={exportBackup}
          onImport={importBackup}
          storageInfo={storageInfo}
          authUser={authUser}
          onAuthAuthed={(token, user) => { setAuthToken(token); setAuthUser(user) }}
          onAuthLogout={() => { setAuthToken(null); setAuthUser(null) }}
        />
      )}

      <button className="add-fab" onClick={() => setComposerOpen(true)} aria-label="Yemek ekle"><Plus size={27} /><span>Yemek ekle</span></button>
      <nav className="bottom-nav">
        <button className={tab === 'today' ? 'active' : ''} onClick={() => setTab('today')} aria-current={tab === 'today' ? 'page' : undefined}><Home size={20} /><span>Bugün</span></button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')} aria-current={tab === 'history' ? 'page' : undefined}><CalendarDays size={20} /><span>Takvim</span></button>
        <button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')} aria-current={tab === 'settings' ? 'page' : undefined}><Settings size={20} /><span>Hedefler</span></button>
      </nav>

      {composerOpen && <MealComposer date={selectedDate} recent={recent} onClose={() => setComposerOpen(false)} onSave={addMeal} onQuickAdd={quickAdd} />}
      {editingMeal && <MealEditor meal={editingMeal} onClose={() => setEditingMeal(null)} onSave={updateMeal} />}
      {toast && <div className={`toast ${toast.tone}`} role="status">{toast.message}</div>}
    </div>
  )
}
