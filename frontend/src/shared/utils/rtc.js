/**
 * WebRTC ICE servers for live sessions. STUN is public; TURN credentials come from
 * the build environment (VITE_TURN_URLS / VITE_TURN_USERNAME / VITE_TURN_CREDENTIAL)
 * instead of being written into the code.
 */
export const iceServers = () => {
  const servers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
  const urls = (import.meta.env.VITE_TURN_URLS || '').split(',').map(s => s.trim()).filter(Boolean)
  if (urls.length && import.meta.env.VITE_TURN_USERNAME && import.meta.env.VITE_TURN_CREDENTIAL) {
    servers.push({ urls, username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL })
  }
  return servers
}

export const hasTurnServer = () => Boolean(import.meta.env.VITE_TURN_URLS)
