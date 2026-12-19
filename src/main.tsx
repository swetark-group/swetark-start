import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { applyEffects } from '@/features/effects/effects-preference'
import '@fontsource/amita/devanagari-700.css'
import '@/styles/globals.css'

applyEffects()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
