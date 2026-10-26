import React, { useEffect, useState, useCallback } from 'react'
import { useSocket } from '../context/SocketContext'
import { Phone, PhoneOff } from 'lucide-react'
import VideoCallModal from './VideoCallModal'

export default function GlobalCallListener() {
  const socket = useSocket()

  const [incomingCall, setIncomingCall] = useState(null)
  const [callActive, setCallActive] = useState(false)
  const [callData, setCallData] = useState(null)

  useEffect(() => {
    if (!socket) return

    const handleIncomingCall = (callerData) => {
      console.log('Incoming call from:', callerData)
      setIncomingCall(callerData)
    }

    const handleCallEnded = () => {
      setIncomingCall(null)
      setCallActive(false)
      setCallData(null)
    }

    const handleCallRejected = () => {
      setIncomingCall(null)
    }

    socket.on('incoming_call', handleIncomingCall)
    socket.on('call_ended', handleCallEnded)
    socket.on('call_rejected', handleCallRejected)

    return () => {
      socket.off('incoming_call', handleIncomingCall)
      socket.off('call_ended', handleCallEnded)
      socket.off('call_rejected', handleCallRejected)
    }
  }, [socket])

  const acceptCall = useCallback(() => {
    if (!incomingCall || !socket) return
    socket.emit('accept_call', { callerId: incomingCall.id })
    setCallData({ ...incomingCall, isCaller: false })
    setCallActive(true)
    setIncomingCall(null)
  }, [incomingCall, socket])

  const rejectCall = useCallback(() => {
    if (!incomingCall || !socket) return
    socket.emit('reject_call', { callerId: incomingCall.id })
    setIncomingCall(null)
  }, [incomingCall, socket])

  return (
    <>
      {/* ── Incoming Call Popup ── */}
      {incomingCall && !callActive && (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#0B0B0C]/95 border border-white/15 rounded-[28px] p-8 max-w-sm w-full text-center shadow-[0_24px_64px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
            {/* Caller Avatar */}
            <div className="relative mx-auto mb-5 w-24 h-24">
              <div className="absolute inset-0 rounded-full border border-white/20 animate-ping" />
              <div className="relative w-24 h-24 rounded-full bg-[#1A1D20] border border-white/20 flex items-center justify-center text-3xl font-black text-white font-['Syne'] shadow-xl">
                {incomingCall.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
            </div>

            <h3 className="text-xl font-bold text-white font-['Inter_Tight'] mb-1">
              {incomingCall.name}
            </h3>
            <p className="text-xs uppercase tracking-[0.16em] text-[#9EA3A9] font-['Inter_Tight'] mb-8">
              Incoming Video Call
            </p>

            <div className="flex justify-center gap-6">
              {/* Decline Button */}
              <button
                onClick={rejectCall}
                aria-label="Decline Call"
                className="flex flex-col items-center gap-2 group cursor-pointer"
              >
                <div className="w-14 h-14 rounded-full bg-[#B42318] hover:bg-red-700 flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-105 active:scale-95">
                  <PhoneOff size={22} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-red-300 font-['Inter_Tight']">
                  Decline
                </span>
              </button>

              {/* Accept Button */}
              <button
                onClick={acceptCall}
                aria-label="Accept Call"
                className="flex flex-col items-center gap-2 group cursor-pointer"
              >
                <div className="w-14 h-14 rounded-full bg-[#067647] hover:bg-emerald-700 flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-105 active:scale-95">
                  <Phone size={22} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 font-['Inter_Tight']">
                  Accept
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Active Video Call Modal ── */}
      {callActive && callData && (
        <VideoCallModal
          callData={callData}
          onClose={() => {
            setCallActive(false)
            setCallData(null)
          }}
        />
      )}
    </>
  )
}
