import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import ErrorBoundary from './shared/components/ErrorBoundary'
import './index.css'
import './styles/skin-atelier.css' // after index.css: the skin re-values its tokens
import App from './App.jsx'
import { applySkin } from './shared/utils/skin'
import { preloadRoute } from './shared/utils/lazyPage'

// Set the skin before the first render so there is no flash of the other canvas.
applySkin(window.location.pathname)

// The home page's largest element is its hero photo, which the browser would otherwise find only
// after the page's own script has loaded and rendered. Start the download now.
if (window.location.pathname === '/') {
  const hero = document.createElement('link')
  hero.rel = 'preload'
  hero.as = 'image'
  hero.href = '/images/hero/hero-athlete-cutout.webp'
  hero.fetchPriority = 'high'
  document.head.appendChild(hero)
}

const render = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)

// Fetch the first page's code, then render it directly instead of a loading screen first.
// On a slow connection, stop waiting after two seconds and show the loading screen as before.
Promise.race([preloadRoute(window.location.pathname), new Promise((resolve) => setTimeout(resolve, 2000))])
  .catch(() => { /* the page's own error screen handles a chunk that will not load */ })
  .then(render)
