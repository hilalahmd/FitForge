import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import ErrorBoundary from './shared/components/ErrorBoundary'
import './index.css'
import './styles/skin-atelier.css' // after index.css: the skin re-values its tokens
import App from './App.jsx'
import { applySkin } from './shared/utils/skin'

// Set the skin before the first render so there is no flash of the other canvas.
applySkin(window.location.pathname)

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || 'dummy-google-client-id'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <GoogleOAuthProvider clientId={googleClientId}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </GoogleOAuthProvider>
    </ErrorBoundary>
  </StrictMode>,
)
