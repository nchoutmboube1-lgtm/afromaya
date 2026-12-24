import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/josefin-sans'
import './admin.css'
import { App } from './App'

createRoot(document.getElementById('admin')!).render(<StrictMode><App /></StrictMode>)
