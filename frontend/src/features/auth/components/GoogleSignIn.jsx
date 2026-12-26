import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { GOOGLE_ENABLED } from './authHelpers'

/**
 * "OR" divider + Google button. Renders nothing when VITE_GOOGLE_CLIENT_ID is not set.
 * `onCredential(credential)` gets the Google ID token.
 *
 * The provider is mounted here, not around the whole app, because it is what downloads
 * Google's sign-in script: only the pages that show the button should pay for it.
 */
export default function GoogleSignIn({ onCredential, onError, text = 'continue_with' }) {
  if (!GOOGLE_ENABLED) return null
  return (
    <>
      <div className="flex items-center gap-3 py-2">
        <div className="flex-1 h-px bg-line" />
        <span className="text-[11px] font-bold text-ink-500 uppercase tracking-widest">OR</span>
        <div className="flex-1 h-px bg-line" />
      </div>
      <div className="flex justify-center w-full">
        <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
        <GoogleLogin
          onSuccess={(response) => {
            if (response?.credential) onCredential(response.credential)
            else onError?.('Google did not return a sign-in token. Please try again.')
          }}
          onError={() => onError?.('Google sign-in was cancelled or failed.')}
          theme="outline"
          shape="pill"
          size="large"
          text={text}
          width="100%"
        />
        </GoogleOAuthProvider>
      </div>
    </>
  )
}
