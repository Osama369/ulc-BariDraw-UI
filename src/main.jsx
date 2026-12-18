import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './axiosConfig'
import './index.css'
import App from './App.jsx'
import {Provider} from "react-redux"
import store from './redux/store.js'
import { captureInstallPrompt } from './hooks/useInstallApp'

captureInstallPrompt()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.error('Service worker failed', err))
  })
}

createRoot(document.getElementById('root')).render(
  <Provider store={store}>  
  <StrictMode>
    <App />
  </StrictMode>
  </Provider>
)
