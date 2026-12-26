import { createContext, useContext, useEffect, useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { applySkin, skinForPath } from '../utils/skin'

const ThemeContext = createContext()

export const useTheme = () => useContext(ThemeContext)

export const ThemeProvider = ({ children }) => {
  const { pathname } = useLocation()
  // 'atelier' on client-facing routes, 'editorial' in the coach and staff workspace.
  const theme = skinForPath(pathname)

  // Before paint, so moving between the two areas never shows the wrong canvas.
  useLayoutEffect(() => {
    applySkin(pathname)
  }, [pathname])

  useEffect(() => {
    const root = window.document.documentElement
    root.classList.remove('theme-light', 'theme-dark', 'light', 'dark')
    localStorage.removeItem('fitforge_theme')
  }, [])

  // toggleTheme remains exported as a no-op so nothing breaks
  const toggleTheme = () => {}

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
