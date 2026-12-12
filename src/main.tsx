import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

const savedTheme = localStorage.getItem('pano.theme')
document.documentElement.setAttribute('data-theme', savedTheme === 'dark' ? 'dark' : 'light')

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// PWA: üretimde service worker'ı kaydet (offline kabuk ve varlık önbelleği).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker kaydı başarısız:', error)
    })
  })
}
