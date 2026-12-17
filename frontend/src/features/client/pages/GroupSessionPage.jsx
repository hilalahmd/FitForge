import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Mic, MicOff, Video, VideoOff, PhoneOff, Users, Loader2, MessageSquare, Clock } from 'lucide-react'
import { useSocket } from '../../../shared/context/SocketContext'
import { useAuth } from '../../../shared/context/AuthContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { iceServers } from '../../../shared/utils/rtc'
import { isObjectId } from '../utils/plans'
import { formatTime, formatDay, useNow } from '../utils/sessionTime'

/**
 * Live video room for a booked session (the route param is the slot id).
 * Used by clients at /dashboard/video/:sessionId and by trainers at /trainer/video/:sessionId.
 * Access is checked over HTTP first, then again by the server when joining the socket room.
 */

const plainDescription = (d) => ({ type: d.type, sdp: d.sdp })
const plainCandidate = (c) => ({
  candidate: c.candidate,
  sdpMid: c.sdpMid ?? null,
  sdpMLineIndex: c.sdpMLineIndex ?? null,
  usernameFragment: c.usernameFragment ?? null
})

function RemoteVideo({ stream, label }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  return (
    <>
      <video ref={ref} autoPlay playsInline className="w-full h-full object-cover" aria-label={`Video of ${label}`} />
      <div className="absolute bottom-4 left-4 bg-black/60 px-3 py-1 rounded-full text-xs font-semibold text-white">{label}</div>
    </>
  )
}

function DarkScreen({ children }) {
  return (
    <div className="min-h-dvh w-full bg-[#0B0B0C] flex flex-col items-center justify-center text-center px-6 text-gray-300">
      {children}
    </div>
  )
}

export default function GroupSessionPage() {
  const { sessionId: roomId } = useParams()
  const navigate = useNavigate()
  const socket = useSocket()
  const { user } = useAuth()
  const now = useNow(15000)

  const isCoach = user?.role === 'trainer' || user?.role === 'wellness_coach'
  const backPath = isCoach ? '/trainer/schedule' : '/dashboard/schedule'
  const tz = user?.timezone
  const userId = user?._id

  // ── Access (HTTP pre-check) ──────────────────────────────────────────────
  const validId = isObjectId(roomId)
  const [access, setAccess] = useState(() => (validId
    ? { status: 'checking' }
    : { status: 'denied', message: 'This session link is not valid.' }))
  const [accessKey, setAccessKey] = useState(0)

  useEffect(() => {
    if (!validId) return undefined
    let active = true
    apiClient.get(`/schedule/slots/${roomId}/verify-access`)
      .then(({ data }) => {
        if (!active) return
        if (data.canJoin) setAccess({ status: 'allowed', startTime: data.startTime, endTime: data.endTime })
        else setAccess({ status: 'denied', message: data.message || 'You cannot join this session.' })
      })
      .catch((err) => {
        if (!active) return
        if (err.status === 403 || err.status === 402 || err.status === 404) {
          setAccess({
            status: 'denied',
            message: errorMessage(err),
            opensAt: err.data?.opensAt || null,
            planRequired: err.status === 402 || err.code === 'PLAN_REQUIRED'
          })
        } else {
          setAccess({ status: 'error', message: errorMessage(err) })
        }
      })
    return () => { active = false }
  }, [roomId, validId, accessKey])

  const recheckAccess = useCallback(() => {
    setAccess({ status: 'checking' })
    setAccessKey(k => k + 1)
  }, [])

  // Too early: check again automatically when the room opens (if that is within a day).
  useEffect(() => {
    if (access.status !== 'denied' || !access.opensAt) return undefined
    const wait = new Date(access.opensAt).getTime() - Date.now() + 1000
    if (wait <= 0 || wait > 24 * 3600 * 1000) return undefined
    const timer = setTimeout(recheckAccess, wait)
    return () => clearTimeout(timer)
  }, [access, recheckAccess])

  // ── Local media ──────────────────────────────────────────────────────────
  const [localStream, setLocalStream] = useState(null)
  const [mediaState, setMediaState] = useState('idle') // idle | requesting | ready | failed
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const streamRef = useRef(null)
  const localVideoRef = useRef(null)

  useEffect(() => {
    if (access.status !== 'allowed') return undefined
    let cancelled = false
    const getMedia = async () => {
      setMediaState('requesting')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return }
        streamRef.current = stream
        setLocalStream(stream)
        setMediaState('ready')
      } catch {
        if (!cancelled) setMediaState('failed')
      }
    }
    getMedia()
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }, [access.status])

  // ── Call state ───────────────────────────────────────────────────────────
  const [inCall, setInCall] = useState(false)
  const [callError, setCallError] = useState(null) // { message, replaced }
  const [endsAt, setEndsAt] = useState(null)
  const [peers, setPeers] = useState({}) // userId -> { userName, role, stream, connected }
  const [showChatMenu, setShowChatMenu] = useState(false)
  const peersRef = useRef({}) // userId -> { pc, userName, role, stream, connected, pendingIce: [] }

  useEffect(() => {
    if (localVideoRef.current && localStream && localVideoRef.current.srcObject !== localStream) {
      localVideoRef.current.srcObject = localStream
    }
  }, [localStream, inCall, mediaState])

  // ── Signalling (join_video_room + room_offer/answer/ice) ─────────────────
  useEffect(() => {
    if (!inCall || !socket || !userId) return undefined

    const publish = () => {
      const snapshot = {}
      Object.entries(peersRef.current).forEach(([id, p]) => {
        snapshot[id] = { userName: p.userName, role: p.role, stream: p.stream, connected: p.connected }
      })
      setPeers(snapshot)
    }

    const removePeer = (userId) => {
      const peer = peersRef.current[userId]
      if (!peer) return
      peer.pc.close()
      delete peersRef.current[userId]
      publish()
    }

    const removeAll = () => {
      Object.values(peersRef.current).forEach(p => p.pc.close())
      peersRef.current = {}
      publish()
    }

    const createPeer = ({ userId, userName, role }) => {
      const existing = peersRef.current[userId]
      if (existing) {
        if (userName) existing.userName = userName
        if (role) existing.role = role
        return existing
      }
      const pc = new RTCPeerConnection({ iceServers: iceServers() })
      const stream = streamRef.current
      if (stream) stream.getTracks().forEach(track => pc.addTrack(track, stream))
      // Still receive audio and video when this side has no camera or microphone.
      if (!stream?.getAudioTracks().length) pc.addTransceiver('audio', { direction: 'recvonly' })
      if (!stream?.getVideoTracks().length) pc.addTransceiver('video', { direction: 'recvonly' })

      const peer = { pc, userName: userName || 'Participant', role, stream: null, connected: false, pendingIce: [] }
      peersRef.current[userId] = peer

      pc.onicecandidate = (event) => {
        if (event.candidate?.candidate) {
          socket.emit('room_ice', { roomId, targetUserId: userId, candidate: plainCandidate(event.candidate) })
        }
      }
      pc.ontrack = (event) => {
        peer.stream = event.streams[0] || new MediaStream([event.track])
        publish()
      }
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') { peer.connected = true; publish() }
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') removePeer(userId)
      }
      publish()
      return peer
    }

    const flushIce = async (peer) => {
      const queued = peer.pendingIce.splice(0)
      for (const c of queued) {
        try { await peer.pc.addIceCandidate(c) } catch { /* stale candidate */ }
      }
    }

    const onExistingPeers = async (list) => {
      for (const info of list || []) {
        if (info.userId === userId || peersRef.current[info.userId]) continue
        const peer = createPeer(info)
        try {
          const offer = await peer.pc.createOffer()
          await peer.pc.setLocalDescription(offer)
          socket.emit('room_offer', { roomId, targetUserId: info.userId, offer: plainDescription(peer.pc.localDescription) })
        } catch {
          removePeer(info.userId)
        }
      }
    }

    const onPeerJoined = (info) => {
      if (info.userId === userId) return
      // A rejoining peer starts over with a fresh connection; it sends the offer.
      if (peersRef.current[info.userId]) removePeer(info.userId)
      createPeer(info)
    }

    const onOffer = async ({ offer, fromUserId }) => {
      const peer = createPeer({ userId: fromUserId })
      try {
        await peer.pc.setRemoteDescription(offer)
        await flushIce(peer)
        const answer = await peer.pc.createAnswer()
        await peer.pc.setLocalDescription(answer)
        socket.emit('room_answer', { roomId, targetUserId: fromUserId, answer: plainDescription(peer.pc.localDescription) })
      } catch {
        removePeer(fromUserId)
      }
    }

    const onAnswer = async ({ answer, fromUserId }) => {
      const peer = peersRef.current[fromUserId]
      if (!peer) return
      try {
        await peer.pc.setRemoteDescription(answer)
        await flushIce(peer)
      } catch {
        removePeer(fromUserId)
      }
    }

    const onIce = async ({ candidate, fromUserId }) => {
      const peer = peersRef.current[fromUserId]
      if (!peer || !candidate) return
      if (!peer.pc.remoteDescription) { peer.pendingIce.push(candidate); return }
      try { await peer.pc.addIceCandidate(candidate) } catch { /* ignore */ }
    }

    const onPeerLeft = ({ userId }) => removePeer(userId)

    const onDenied = ({ roomId: deniedRoom, message }) => {
      if (deniedRoom === roomId) setCallError({ message: message || 'You cannot join this session.' })
    }

    const onReplaced = ({ roomId: replacedRoom }) => {
      if (replacedRoom !== roomId) return
      removeAll()
      setCallError({ message: 'You joined this session from another tab or device, so this window left the session.', replaced: true })
    }

    const join = () => {
      socket.emit('join_video_room', { roomId }, (ack) => {
        if (!ack?.ok) {
          setCallError({ message: ack?.message || 'You cannot join this session.' })
          return
        }
        setEndsAt(ack.endsAt || null)
      })
    }

    const onDisconnect = () => removeAll() // the server drops us from the room; we rejoin on reconnect

    socket.on('existing_peers', onExistingPeers)
    socket.on('peer_joined', onPeerJoined)
    socket.on('room_offer', onOffer)
    socket.on('room_answer', onAnswer)
    socket.on('room_ice', onIce)
    socket.on('peer_left', onPeerLeft)
    socket.on('video_room_denied', onDenied)
    socket.on('video_room_replaced', onReplaced)
    socket.on('disconnect', onDisconnect)
    socket.on('connect', join)
    if (socket.connected) join()

    return () => {
      socket.emit('leave_video_room', { roomId })
      socket.off('existing_peers', onExistingPeers)
      socket.off('peer_joined', onPeerJoined)
      socket.off('room_offer', onOffer)
      socket.off('room_answer', onAnswer)
      socket.off('room_ice', onIce)
      socket.off('peer_left', onPeerLeft)
      socket.off('video_room_denied', onDenied)
      socket.off('video_room_replaced', onReplaced)
      socket.off('disconnect', onDisconnect)
      socket.off('connect', join)
      Object.values(peersRef.current).forEach(p => p.pc.close())
      peersRef.current = {}
    }
  }, [inCall, socket, userId, roomId])

  // ── Controls ─────────────────────────────────────────────────────────────
  const toggleMute = () => {
    const track = streamRef.current?.getAudioTracks()[0]
    if (track) { track.enabled = !track.enabled; setIsMuted(!track.enabled) }
  }

  const toggleVideo = () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (track) { track.enabled = !track.enabled; setIsVideoOff(!track.enabled) }
  }

  const leave = () => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    setInCall(false)
    navigate(backPath)
  }

  const retryJoin = () => {
    setCallError(null)
    setInCall(false)
    recheckAccess()
  }

  // Chat is only possible between a client and their coach.
  const chatTargets = Object.entries(peers).filter(([, p]) => (isCoach ? p.role === 'client' : p.role === 'trainer'))
  const openChat = (peerId) => {
    window.open(isCoach ? `/trainer/chat/${peerId}` : `/dashboard/chat/${peerId}`, '_blank', 'noopener')
    setShowChatMenu(false)
  }

  const iconButton = (active) => `p-3.5 rounded-full border transition-all ${active ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-white/5 border-white/10 text-white hover:bg-white/15'}`

  // ── Render ───────────────────────────────────────────────────────────────
  if (access.status === 'checking') {
    return (
      <DarkScreen>
        <Loader2 size={32} className="animate-spin text-white mb-3" aria-hidden="true" />
        <span role="status">Checking your access to this session…</span>
      </DarkScreen>
    )
  }

  if (access.status === 'denied' || access.status === 'error' || callError) {
    const message = callError?.message || access.message
    return (
      <DarkScreen>
        <div className="bg-white/5 border border-white/10 p-6 rounded-2xl max-w-md" role="alert">
          <h1 className="text-lg font-bold text-white mb-2">
            {access.opensAt ? 'This session has not opened yet' : 'You cannot join right now'}
          </h1>
          <p className="text-sm text-gray-300">{message}</p>
          {access.opensAt && (
            <p className="text-sm text-gray-300 mt-3 flex items-center justify-center gap-2">
              <Clock size={14} aria-hidden="true" />
              The room opens at {formatTime(access.opensAt, tz)}, {formatDay(access.opensAt, tz)}.
            </p>
          )}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {access.planRequired ? (
            <Link to="/plans" className="px-6 py-2.5 bg-white text-ink-950 rounded-xl text-sm font-semibold">See plans</Link>
          ) : !callError?.replaced && (
            <button type="button" onClick={callError ? retryJoin : recheckAccess} className="px-6 py-2.5 bg-white text-ink-950 rounded-xl text-sm font-semibold cursor-pointer">
              {access.opensAt ? 'Check again' : 'Try again'}
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate(backPath)}
            className="px-6 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Back to schedule
          </button>
        </div>
      </DarkScreen>
    )
  }

  if (mediaState === 'idle' || mediaState === 'requesting') {
    return (
      <DarkScreen>
        <Loader2 size={32} className="animate-spin text-white mb-4" aria-hidden="true" />
        <span className="text-lg font-bold text-white mb-2">Requesting camera and microphone</span>
        <span className="text-sm">Allow access in your browser to be seen and heard.</span>
      </DarkScreen>
    )
  }

  // A. Lobby
  if (!inCall) {
    return (
      <div className="min-h-dvh w-full bg-[#0B0B0C] flex flex-col items-center justify-center px-6 py-10">
        <div className="max-w-md w-full text-center space-y-6">
          <h1 className="text-3xl font-black text-white">Ready to join?</h1>
          <p className="text-gray-400 text-sm">
            {access.startTime && access.endTime
              ? `Session ${formatTime(access.startTime, tz)} – ${formatTime(access.endTime, tz)}, ${formatDay(access.startTime, tz)}.`
              : 'Check your camera and microphone before you join.'}
          </p>

          {mediaState === 'failed' && (
            <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 p-3 rounded-lg text-sm text-left" role="status">
              Your camera or microphone could not be used (permission denied, missing, or in use by another app). You can still join and watch.
            </div>
          )}

          <div className="relative aspect-video bg-[#141517] rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
            <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" aria-label="Your camera preview" />
            {(isVideoOff || mediaState === 'failed') && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/90 text-gray-400 text-xs tracking-widest uppercase">
                Camera off
              </div>
            )}
          </div>

          {mediaState === 'ready' && (
            <div className="flex justify-center gap-4">
              <button type="button" onClick={toggleMute} className={iconButton(isMuted)} aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={isMuted}>
                {isMuted ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
              </button>
              <button type="button" onClick={toggleVideo} className={iconButton(isVideoOff)} aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'} aria-pressed={isVideoOff}>
                {isVideoOff ? <VideoOff size={20} aria-hidden="true" /> : <Video size={20} aria-hidden="true" />}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setInCall(true)}
            disabled={!socket}
            className="w-full py-3.5 bg-white hover:bg-white/90 disabled:opacity-50 text-ink-950 font-bold rounded-xl shadow-lg transition-all"
          >
            {socket ? 'Join session' : 'Connecting…'}
          </button>
          <button type="button" onClick={leave} className="text-sm text-gray-400 hover:text-white">Back to schedule</button>
        </div>
      </div>
    )
  }

  // B. In call
  const peerEntries = Object.entries(peers)
  const sessionOver = endsAt && now > new Date(endsAt).getTime()

  return (
    <div className="min-h-dvh w-full bg-[#0B0B0C] flex flex-col p-4 sm:p-6 overflow-y-auto overflow-x-hidden">
      <div className="max-w-6xl mx-auto w-full flex items-center justify-between text-xs text-gray-400 mb-3">
        <span>{peerEntries.length + 1} in session</span>
        {endsAt && <span>{sessionOver ? 'The scheduled time is over' : `Ends at ${formatTime(endsAt, tz)}`}</span>}
      </div>

      <div className="flex-1 grid gap-4 grid-cols-1 lg:grid-cols-2 max-w-6xl mx-auto w-full">
        <div className="relative bg-[#141517] border border-white/5 rounded-2xl overflow-hidden aspect-video">
          <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" aria-label="Your camera" />
          {(isVideoOff || mediaState === 'failed') && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/90 text-gray-400 text-xs tracking-widest uppercase">Camera off</div>
          )}
          <div className="absolute bottom-4 left-4 bg-black/60 px-3 py-1 rounded-full text-xs font-semibold text-white">You ({user?.name})</div>
        </div>

        {peerEntries.length === 0 && (
          <div className="bg-[#141517] border border-white/5 rounded-2xl flex flex-col items-center justify-center aspect-video text-sm" role="status">
            <Loader2 size={32} className="animate-spin text-gray-600 mb-3" aria-hidden="true" />
            <span className="text-gray-400 font-medium">
              {isCoach ? 'Waiting for your clients to join…' : 'Waiting for your trainer to join…'}
            </span>
          </div>
        )}

        {peerEntries.map(([peerUserId, peer]) => (
          <div key={peerUserId} className="relative bg-[#141517] border border-white/5 rounded-2xl overflow-hidden aspect-video flex items-center justify-center">
            {peer.stream ? (
              <RemoteVideo stream={peer.stream} label={peer.userName || 'Participant'} />
            ) : (
              <div className="flex flex-col items-center text-gray-400 text-sm">
                {peer.connected ? <Users size={28} className="mb-2" aria-hidden="true" /> : <Loader2 size={24} className="animate-spin mb-2" aria-hidden="true" />}
                <span>{peer.userName || 'Participant'} · {peer.connected ? 'no camera' : 'connecting…'}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="h-20 shrink-0 flex items-center justify-center gap-4 mt-4">
        <button type="button" onClick={toggleMute} disabled={mediaState !== 'ready'} className={`${iconButton(isMuted)} disabled:opacity-40`} aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={isMuted}>
          {isMuted ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
        </button>
        <button type="button" onClick={toggleVideo} disabled={mediaState !== 'ready'} className={`${iconButton(isVideoOff)} disabled:opacity-40`} aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'} aria-pressed={isVideoOff}>
          {isVideoOff ? <VideoOff size={22} aria-hidden="true" /> : <Video size={22} aria-hidden="true" />}
        </button>

        {chatTargets.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => (chatTargets.length === 1 ? openChat(chatTargets[0][0]) : setShowChatMenu(v => !v))}
              className="p-3.5 rounded-full border bg-white/10 border-white/20 text-white hover:bg-white/20 shadow-lg transition-all"
              aria-label={chatTargets.length === 1 ? `Message ${chatTargets[0][1].userName} in a new tab` : 'Message a participant'}
              aria-expanded={chatTargets.length > 1 ? showChatMenu : undefined}
            >
              <MessageSquare size={22} aria-hidden="true" />
            </button>
            {showChatMenu && chatTargets.length > 1 && (
              <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-52 bg-[#141517] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50">
                <div className="px-3 py-2 border-b border-white/5 text-xs font-semibold text-gray-400">Message (opens a new tab)</div>
                {chatTargets.map(([pId, p]) => (
                  <button key={pId} type="button" onClick={() => openChat(pId)} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/5 truncate">
                    {p.userName || 'Participant'}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <button type="button" onClick={leave} className="p-3.5 rounded-full bg-[#B42318] hover:bg-[#912015] text-white shadow-lg transition-all" aria-label="Leave session">
          <PhoneOff size={22} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
