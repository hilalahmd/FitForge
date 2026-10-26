import React, { createContext, useContext, useEffect } from 'react'

const ThemeContext = createContext()

export const useTheme = () => useContext(ThemeContext)

export const ThemeProvider = ({ children }) => {
  // FitForge Editorial Single Theme: mid-grey monochrome canvas
  const theme = 'editorial'

  useEffect(() => {
    const root = window.document.documentElement
    root.classList.remove('theme-light', 'theme-dark', 'light', 'dark')
    root.classList.add('theme-editorial')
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
