import { lazy } from 'react'
import { createRoutesFromElements, matchRoutes } from 'react-router-dom'

/**
 * React.lazy for route pages, with a way to fetch the page's code before it is rendered.
 *
 * On first load React would otherwise render the loading fallback, and it then keeps a fallback on
 * screen for at least 300 ms. If the code is already here when the page first renders, the thenable
 * below settles synchronously and React renders the page straight away, with no fallback.
 */
export const lazyPage = (load) => {
  let loaded = null
  const fetchPage = () => load().then((module) => { loaded = module; return module })
  const Page = lazy(() => (loaded ? { then: (resolve) => resolve(loaded) } : fetchPage()))
  Page.preload = fetchPage
  return Page
}

let routeTable = []

/** Called once by App with its <Route> elements. */
export const registerRoutes = (routeElements) => {
  routeTable = createRoutesFromElements(routeElements)
}

/** Fetches the code of every lazy page on the route that matches `pathname`. */
export const preloadRoute = (pathname) =>
  Promise.all((matchRoutes(routeTable, pathname) || []).map(({ route }) => route.element?.type?.preload?.()))
