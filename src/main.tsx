import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import UpdatePilotApp from './UpdatePilotApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UpdatePilotApp />
  </StrictMode>,
)
