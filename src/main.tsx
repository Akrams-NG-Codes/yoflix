import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import YoflixApp from './YoflixApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <YoflixApp />
  </StrictMode>,
)
