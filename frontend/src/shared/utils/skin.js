/**
 * Skins re-value the design tokens (see src/styles/skin-atelier.css).
 *  - 'atelier': the look of the whole app (public site, sign-in, client app,
 *    coach and staff workspace).
 *  - 'editorial': the default token values in tokens.css. No route uses it now;
 *    return it from skinForPath to give an area the older studio-grey look.
 * The skin sits on <html>, so it is right before the first paint and portals
 * (dialogs, toasts) get it too.
 */
const THEME_COLOR = { atelier: '#F2F0EC', editorial: '#BDBEC1' }

// eslint-disable-next-line no-unused-vars -- the route is the hook for per-area skins
export const skinForPath = (pathname = '/') => 'atelier'

export const applySkin = (pathname) => {
  const skin = skinForPath(pathname)
  const root = document.documentElement
  if (root.dataset.skin !== skin) {
    root.dataset.skin = skin
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[skin])
  }
  return skin
}
