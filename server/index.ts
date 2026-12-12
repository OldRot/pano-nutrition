import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { z } from 'zod'
import { estimateGrams, matchLocalFood, parseLocalFoods, LOCAL_CATALOG, type FoodCandidate, type Macro } from './catalog.js'
import { registerUser, loginUser, verifyToken, findOrCreateGoogleUser } from './auth.js'
import { db } from './db.js'

const app = express()
const port = Number(process.env.PORT || 8787)

// Security headers (also protects the built SPA served below)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
  next()
})

// CORS: same-origin by default; cross-origin only for allow-listed origins (CORS_ORIGINS) and local dev.
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true)
    if (allowedOrigins.includes(origin)) return callback(null, true)
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return callback(null, true)
    return callback(null, false)
  },
}))
app.use(express.json({ limit: '12mb' }))

// Simple in-memory per-IP rate limiter (single-instance deployment)
const rateBuckets = new Map<string, { count: number; resetAt: number }>()
function rateLimit(prefix: string, limit: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now()
    if (rateBuckets.size > 10000) {
      for (const [key, bucket] of rateBuckets) if (now > bucket.resetAt) rateBuckets.delete(key)
    }
    const key = `${prefix}:${req.ip || 'unknown'}`
    let bucket = rateBuckets.get(key)
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs }
      rateBuckets.set(key, bucket)
    }
    bucket.count += 1
    if (bucket.count > limit) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)))
      return res.status(429).json({ error: 'Çok fazla istek. Biraz bekleyip tekrar deneyin.' })
    }
    next()
  }
}

const requestSchema = z.object({
  description: z.string().max(2000).default(''),
  imageDataUrl: z.string().max(12_000_000).optional(),
})

const analysisSchema = z.object({
  mealName: z.string(),
  items: z.array(z.object({
    name: z.string(),
    grams: z.number().nonnegative(),
    confidence: z.enum(['high', 'medium', 'low']),
  })),
  confidence: z.enum(['exact', 'estimated']),
  notes: z.string().optional(),
})

app.get('/api/health', (_req, res) => res.json({ ok: true, ai: Boolean(process.env.OPENAI_API_KEY) }))
app.get('/api/catalog', (_req, res) => res.json(LOCAL_CATALOG))

app.post('/api/analyze', rateLimit('analyze', 30, 60_000), async (req, res) => {
  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Geçersiz istek', detail: parsed.error.flatten() })

  try {
    // AI quota is spent only for signed-in users; guests fall back to local analysis.
    const analysis = process.env.OPENAI_API_KEY && getAuthUser(req)
      ? await analyzeWithAI(parsed.data)
      : localAnalysis(parsed.data.description)
    const nutrition = await enrichNutrition(analysis)
    res.json({ ...nutrition, requestDescription: parsed.data.description })
  } catch (error) {
    console.error(error)
    const fallback = localAnalysis(parsed.data.description)
    res.json({ ...await enrichNutrition(fallback), warning: 'AI servisi şu anda kullanılamadı; yerel katalogla tahmin yapıldı.' })
  }
})


app.post('/api/suggest', rateLimit('suggest', 60, 60_000), async (req, res) => {
  const schema = z.object({ remaining: z.object({ calories: z.number(), protein: z.number(), carbs: z.number(), fat: z.number() }), recentMeals: z.array(z.string()).max(12) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Geçersiz istek' })
  res.json(suggestMeal(parsed.data.remaining, parsed.data.recentMeals))
})


function localAnalysis(description: string) {
  const matches = parseLocalFoods(description)
  if (matches.length > 0) {
    return {
      mealName: matches.map((match) => match.food.name).join(' + '),
      items: matches.map((match) => ({ name: match.food.name, grams: match.grams, confidence: 'medium' as const })),
      confidence: 'estimated' as const,
      notes: 'Miktar metinden tahmin edildi.',
    }
  }
  const first = description.trim().split(/[,;]|\bve\b/i)[0] || 'Karışık yemek'
  return { mealName: first.slice(0, 80), items: [{ name: first.slice(0, 80), grams: estimateGrams(description), confidence: 'low' as const }], confidence: 'estimated' as const, notes: 'Yerel katalogda eşleşme bulunamadı; genel tahmin kullanıldı.' }
}

async function analyzeWithAI(input: z.infer<typeof requestSchema>): Promise<z.infer<typeof analysisSchema>> {
  const apiKey = process.env.OPENAI_API_KEY!
  const content: any[] = [{ type: 'input_text', text: `Yemeği analiz et. Türkçe. Kullanıcı notu: ${input.description || 'Not yok.'} Yemek bileşenlerini, gramajlarını ve güven seviyesini belirle. Mümkünse standart porsiyonlara göre makro tahmini yap. Sadece JSON üret: {"mealName":"","items":[{"name":"","grams":0,"confidence":"high|medium|low"}],"confidence":"exact|estimated","notes":""}` }]
  if (input.imageDataUrl) content.push({ type: 'input_image', image_url: input.imageDataUrl, detail: 'auto' })
  const schema = { type: 'object', additionalProperties: false, properties: { mealName: { type: 'string' }, items: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, grams: { type: 'number' }, confidence: { type: 'string', enum: ['high', 'medium', 'low'] } }, required: ['name', 'grams', 'confidence'] } }, confidence: { type: 'string', enum: ['exact', 'estimated'] }, notes: { type: 'string' } }, required: ['mealName', 'items', 'confidence', 'notes'] }
  const body = { model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', input: [{ role: 'user', content }], text: { format: { type: 'json_schema', name: 'meal_analysis', strict: true, schema } } }
  const response = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`AI ${response.status}: ${await response.text()}`)
  const data = await response.json() as any
  const text = data.output_text || data.output?.flatMap((x: any) => x.content || []).find((x: any) => x.type === 'output_text')?.text
  return analysisSchema.parse(JSON.parse(text))
}


async function enrichNutrition(analysis: z.infer<typeof analysisSchema>) {
  const items: FoodCandidate[] = []
  const sources: Array<{ name: string; url: string }> = []
  for (const item of analysis.items) {
    const local = matchLocalFood(item.name)
    if (local) {
      const factor = item.grams / 100
      items.push({ ...local, name: item.name, macros: { calories: Math.round(local.per100g.calories * factor), protein: round1(local.per100g.protein * factor), carbs: round1(local.per100g.carbs * factor), fat: round1(local.per100g.fat * factor) }, confidence: analysis.confidence === 'exact' && item.confidence === 'high' ? 'exact' : 'estimated', portions: local.portions })
      sources.push(local.source)
    } else {
      const usda = await lookupUsda(item.name)
      if (usda) {
        const factor = item.grams / 100
        items.push({ ...usda, name: item.name, macros: { calories: Math.round(usda.per100g.calories * factor), protein: round1(usda.per100g.protein * factor), carbs: round1(usda.per100g.carbs * factor), fat: round1(usda.per100g.fat * factor) }, confidence: 'estimated', portions: [{ label: '100 g', grams: 100 }] })
        sources.push(usda.source)
      } else {
        const fallback = { calories: 250, protein: 10, carbs: 25, fat: 10 }
        const factor = item.grams / 100
        items.push({ id: `ai-${Date.now()}`, name: item.name, aliases: [], portion: `${item.grams} g`, per100g: fallback, macros: { calories: Math.round(fallback.calories * factor), protein: round1(fallback.protein * factor), carbs: round1(fallback.carbs * factor), fat: round1(fallback.fat * factor) }, confidence: 'estimated', source: { name: 'Genel besin degeri tahmini', url: 'https://fdc.nal.usda.gov/' }, portions: [{ label: `${item.grams} g`, grams: item.grams }] })
        sources.push({ name: 'Genel besin degeri tahmini', url: 'https://fdc.nal.usda.gov/' })
      }
    }
  }
  const macros = items.reduce<Macro>((sum, item) => ({ calories: sum.calories + item.macros.calories, protein: round1(sum.protein + item.macros.protein), carbs: round1(sum.carbs + item.macros.carbs), fat: round1(sum.fat + item.macros.fat) }), { calories: 0, protein: 0, carbs: 0, fat: 0 })
  return { mealName: analysis.mealName, items, macros, confidence: analysis.confidence, notes: analysis.notes, sources: [...new Map(sources.map((s) => [s.url, s])).values()] }
}



async function lookupUsda(query: string): Promise<FoodCandidate | undefined> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search')
    url.searchParams.set('api_key', process.env.USDA_API_KEY || 'DEMO_KEY')
    url.searchParams.set('query', query)
    url.searchParams.set('pageSize', '1')
    url.searchParams.set('dataType', 'Foundation,SR Legacy')
    const response = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    if (!response.ok) return undefined
    const data = await response.json() as any
    const food = data.foods?.[0]
    if (!food) return undefined
    const nutrient = (name: string) => food.foodNutrients?.find((n: any) => n.nutrientName === name)?.value || 0
    return {
      id: String(food.fdcId),
      name: food.description || query,
      aliases: [],
      portion: '100 g',
      per100g: { calories: nutrient('Energy') || 0, protein: nutrient('Protein') || 0, carbs: nutrient('Carbohydrate, by difference') || 0, fat: nutrient('Total lipid (fat)') || 0 },
      macros: { calories: 0, protein: 0, carbs: 0, fat: 0 },
      confidence: 'estimated',
      source: { name: 'USDA FoodData Central', url: 'https://fdc.nal.usda.gov/' },
      portions: [{ label: '100 g', grams: 100 }],
    }
  } catch { return undefined }
}

function suggestMeal(remaining: Macro, recentMeals: string[]) {
  const options = [
    { name: 'Yoğurt, muz ve ceviz', description: '1 kase sade yoğurt + 1 muz + 1 yemek kaşığı ceviz', macros: { calories: 330, protein: 16, carbs: 48, fat: 10 } },
    { name: 'Tavuklu bulgur pilavı', description: '150 g pişmiş tavuk + 150 g bulgur pilavı + yeşillik', macros: { calories: 590, protein: 45, carbs: 72, fat: 12 } },
    { name: 'Ton balığı salata', description: '1 kase ton balığı salata + 1 tam ekmek', macros: { calories: 430, protein: 32, carbs: 38, fat: 13 } },
    { name: 'Yumurta ve avokadolu tost', description: '2 yumurta + 1/2 avokado + 1 dilim tam buğday ekmek', macros: { calories: 440, protein: 20, carbs: 30, fat: 26 } },
  ]
  const seen = recentMeals.join(' ').toLocaleLowerCase('tr-TR')
  const scored = options.map((option) => {
    // Kalan kaloriye ne kadar yakınsa o kadar iyi (0 = tam uyum).
    const calorieFit = Math.min(1, Math.abs(option.macros.calories - remaining.calories) / Math.max(remaining.calories, 250))
    // Kalan protein ihtiyacını karşılama oranı; aşırı protein de cezalandırılır.
    const proteinFit = remaining.protein > 0 ? Math.min(1, Math.abs(option.macros.protein - remaining.protein) / Math.max(remaining.protein, 1)) : 0
    // Son yenenlerde tekrar eden seçenekler geri plana düşer.
    const repeated = seen.includes(option.name.toLocaleLowerCase('tr-TR')) ? 0.5 : 0
    return { option, score: calorieFit * 0.5 + proteinFit * 0.35 + repeated }
  }).sort((a, b) => a.score - b.score)
  return { suggestions: scored.slice(0, 3).map(({ option }) => option), disclaimer: 'Öneri, kalan makrolara ve son yemek çeşitliliğine göre hazırlandı; tıbbi tavsiye değildir.' }
}



function getAuthUser(req: express.Request) {
  const auth = req.headers.authorization;
  const token = auth && auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return null;
  return verifyToken(token);
}

app.post('/api/auth/register', rateLimit('auth', 10, 60_000), (req, res) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) return res.status(400).json({ error: 'E-posta ve şifre gerekli.' });
    const emailNorm = String(email).toLowerCase().trim();
    registerUser(emailNorm, String(password));
    const logged = loginUser(emailNorm, String(password));
    res.json(logged);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Kayıt başarısız.' });
  }
});
app.post('/api/auth/login', rateLimit('auth', 10, 60_000), (req, res) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) return res.status(400).json({ error: 'E-posta ve şifre gerekli.' });
    const result = loginUser(String(email).toLowerCase().trim(), String(password));
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Giriş başarısız.' });
  }
});
app.get('/api/auth/me', (req, res) => {
  const auth = req.headers.authorization;
  const token = auth && auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Giriş gerekli.' });
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Geçersiz oturum.' });
  res.json({ user: { id: payload.sub, email: payload.email } });
});

app.get('/api/auth/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || (req.protocol + '://' + req.get('host') + '/api/auth/google/callback');
  if (!clientId) return res.status(500).send('Google OAuth ayarlanmamis: GOOGLE_CLIENT_ID eksik.');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
  });
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params.toString());
});
app.get('/api/auth/google/callback', async (req, res) => {
  try {
    const code = req.query.code;
    if (!code || typeof code !== 'string') return res.status(400).send('Kod eksik.');
    const clientId = process.env.GOOGLE_CLIENT_ID || '';
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || (req.protocol + '://' + req.get('host') + '/api/auth/google/callback');
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    });
    if (!tokenRes.ok) {
      const t = await tokenRes.text();
      return res.status(400).send('Google token hatasi: ' + t.slice(0, 200));
    }
    const tokens = await tokenRes.json() as { access_token?: string };
    if (!tokens.access_token) return res.status(400).send('Access token alinamadi.');
    const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tokens.access_token } });
    if (!infoRes.ok) return res.status(400).send('Kullanici bilgisi alinamadi.');
    const info = await infoRes.json() as { sub?: string; email?: string };
    if (!info.email || !info.sub) return res.status(400).send('Email/sub eksik.');
    const result = findOrCreateGoogleUser(info.email, info.sub);
    const base = process.env.APP_BASE_URL || (req.protocol + '://' + req.get('host'));
    res.redirect(base.replace(/\/+$/, '') + '/?auth_token=' + encodeURIComponent(result.token));
  } catch (e) {
    console.error(e);
    res.status(500).send('Google giris hatasi.');
  }
});
app.get('/api/me/data', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Giriş gerekli.' });
  const row = db.prepare('SELECT targets, meals, water, water_goal, updated_at FROM user_data WHERE user_id = ?').get(user.sub) as { targets: string|null; meals: string|null; water: string|null; water_goal: number|null; updated_at: string } | undefined;
  if (!row) return res.json({ targets: null, meals: null, water: null, waterGoal: null, updatedAt: null });
  try {
    res.json({
      targets: row.targets ? JSON.parse(row.targets) : null,
      meals: row.meals ? JSON.parse(row.meals) : null,
      water: row.water ? JSON.parse(row.water) : null,
      waterGoal: row.water_goal,
      updatedAt: row.updated_at,
    });
  } catch {
    res.status(500).json({ error: 'Veri okunamadı.' });
  }
});
app.put('/api/me/data', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Giriş gerekli.' });
  const body = req.body as { targets?: unknown; meals?: unknown; water?: unknown; waterGoal?: number | null };
  for (const field of [body.targets, body.meals, body.water]) {
    if (field != null && JSON.stringify(field).length > 5_000_000) {
      return res.status(400).json({ error: 'Veri çok büyük.' });
    }
  }
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT user_id FROM user_data WHERE user_id = ?').get(user.sub);
  if (!existing) {
    db.prepare('INSERT INTO user_data (user_id, targets, meals, water, water_goal, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      user.sub,
      body.targets != null ? JSON.stringify(body.targets) : null,
      body.meals != null ? JSON.stringify(body.meals) : null,
      body.water != null ? JSON.stringify(body.water) : null,
      typeof body.waterGoal === 'number' ? body.waterGoal : null,
      now
    );
  } else {
    db.prepare('UPDATE user_data SET targets = COALESCE(?, targets), meals = COALESCE(?, meals), water = COALESCE(?, water), water_goal = COALESCE(?, water_goal), updated_at = ? WHERE user_id = ?').run(
      body.targets != null ? JSON.stringify(body.targets) : null,
      body.meals != null ? JSON.stringify(body.meals) : null,
      body.water != null ? JSON.stringify(body.water) : null,
      typeof body.waterGoal === 'number' ? body.waterGoal : null,
      now,
      user.sub
    );
  }
  res.json({ ok: true, updatedAt: now });
});

const round1 = (n: number) => Math.round(n * 10) / 10
const distPath = new URL('../dist', import.meta.url).pathname.replace(/^\/(.:)/, '$1')
app.use(express.static(distPath))
app.get('*splat', (_req, res) => res.sendFile(`${distPath}/index.html`))
app.listen(port, () => console.log(`Pano API http://localhost:${port}`))

