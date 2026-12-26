/**
 * Skins re-value the design tokens (see src/styles/skin-atelier.css).
 *  - 'atelier': client-facing pages (public site, sign-in, client app).
 *  - 'editorial': the default tokens, kept for the coach and staff workspace.
 * The skin is chosen from the route, so it is right before the first paint and
 * portals (dialogs, toasts) get it too, because it sits on <html>.
 */
const WORKSPACE = /^\/(trainer|admin|manager)(\/|$)/
const THEME_COLOR = { atelier: '#F2F0EC', editorial: '#BDBEC1' }

export const skinForPath = (pathname = '/') =>
  WORKSPACE.test(pathname) && pathname !== '/manager/login' ? 'editorial' : 'atelier'

export const applySkin = (pathname) => {
  const skin = skinForPath(pathname)
  const root = document.documentElement
  if (root.dataset.skin !== skin) {
    root.dataset.skin = skin
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[skin])
  }
  return skin
}
