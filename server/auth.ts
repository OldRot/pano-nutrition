import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import { db } from './db.js'

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required in production.')
}
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me'

export function registerUser(email: string, password: string) {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined
  if (existing) throw new Error('Bu e-posta zaten kayıtlı.')
  if (password.length < 8) throw new Error('Şifre en az 8 karakter olmalı.')
  const id = randomUUID()
  const password_hash = bcrypt.hashSync(password, 10)
  const created_at = new Date().toISOString()
  db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(id, email, password_hash, created_at)
  db.prepare('INSERT INTO user_data (user_id, targets, meals, water, water_goal, updated_at) VALUES (?, NULL, NULL, NULL, NULL, ?)').run(id, created_at)
  return { id, email }
}

export function loginUser(email: string, password: string) {
  const row = db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?').get(email) as { id: string; email: string; password_hash: string } | undefined
  if (!row) throw new Error('E-posta veya şifre hatalı.')
  if (row.password_hash === '!' || !bcrypt.compareSync(password, row.password_hash)) throw new Error('E-posta veya şifre hatalı.')
  const token = jwt.sign({ sub: row.id, email: row.email }, JWT_SECRET, { expiresIn: '30d' })
  return { token, user: { id: row.id, email: row.email } }
}

export function findOrCreateGoogleUser(email: string, googleId: string) {
  const emailNorm = email.toLowerCase().trim()
  let row = db.prepare('SELECT id, email FROM users WHERE google_id = ?').get(googleId) as { id: string; email: string } | undefined
  if (!row) {
    row = db.prepare('SELECT id, email FROM users WHERE email = ?').get(emailNorm) as { id: string; email: string } | undefined
    if (row) {
      db.prepare('UPDATE users SET google_id = ? WHERE id = ?').run(googleId, row.id)
    } else {
      const id = randomUUID()
      const created_at = new Date().toISOString()
      db.prepare('INSERT INTO users (id, email, password_hash, created_at, google_id) VALUES (?, ?, ?, ?, ?)').run(id, emailNorm, '!', created_at, googleId)
      db.prepare('INSERT INTO user_data (user_id, targets, meals, water, water_goal, updated_at) VALUES (?, NULL, NULL, NULL, NULL, ?)').run(id, created_at)
      row = { id, email: emailNorm }
    }
  }
  const token = jwt.sign({ sub: row.id, email: row.email }, JWT_SECRET, { expiresIn: '30d' })
  return { token, user: { id: row.id, email: row.email } }
}

export function verifyToken(token: string) {
  try {
    return jwt.verify(token, JWT_SECRET) as { sub: string; email: string }
  } catch {
    return null
  }
}
