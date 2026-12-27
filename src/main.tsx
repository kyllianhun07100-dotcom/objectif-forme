import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './index.css'
import { App } from './App'
import { initSync } from './data/sync'
import { startClock } from './ui/notify'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
startClock()
void initSync()
// Demande au navigateur de ne pas purger les données locales.
if (!__SINGLE__) void navigator.storage?.persist?.().catch(() => false)
