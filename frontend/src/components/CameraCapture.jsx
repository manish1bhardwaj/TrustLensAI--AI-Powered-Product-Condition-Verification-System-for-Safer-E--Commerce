import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CameraOff, Check, LoaderCircle, SwitchCamera, X } from 'lucide-react'

// Live camera needs a secure context (https or localhost). Elsewhere PhotoPicker falls back
// to the phone's own camera app through <input capture>.
export const liveCameraSupported = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

const RESOLUTION = { width: { ideal: 1920 }, height: { ideal: 1080 } }

function describeError(err) {
    switch (err?.name) {
        case 'NotAllowedError':
        case 'SecurityError':
            return 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.'
        case 'NotFoundError':
        case 'OverconstrainedError':
            return 'No camera was found on this device.'
        case 'NotReadableError':
        case 'AbortError':
            return 'The camera is being used by another app. Close it and try again.'
        default:
            return "Couldn't start the camera."
    }
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)

// Full-screen camera (on phones) / modal viewfinder (on desktop). Shots are collected here
// and only handed to the picker when the user presses "Add", so they can retake first.
export default function CameraCapture({ remaining, onAdd, onClose }) {
    const dialogRef = useRef(null)
    const videoRef = useRef(null)
    const shutterRef = useRef(null)
    const [status, setStatus] = useState('starting') // starting | live | error
    const [error, setError] = useState('')
    const [attempt, setAttempt] = useState(0)
    const [cameras, setCameras] = useState([])
    const [requestedId, setRequestedId] = useState(null)
    const [activeId, setActiveId] = useState(null)
    const [mirrored, setMirrored] = useState(false)
    const [shots, setShots] = useState([]) // { file, url }
    const [flash, setFlash] = useState(false)
    const shotsRef = useRef(shots)
    shotsRef.current = shots
    const shotNo = useRef(0)

    const left = remaining - shots.length

    // Removing the element on unmount takes it out of the top layer; no explicit close() needed.
    useEffect(() => {
        if (!dialogRef.current.open) dialogRef.current.showModal()
    }, [])

    useEffect(() => {
        if (status === 'live') shutterRef.current?.focus()
    }, [status])

    useEffect(() => () => shotsRef.current.forEach((s) => URL.revokeObjectURL(s.url)), [])

    // (Re)start the stream whenever the chosen camera changes or the user retries.
    useEffect(() => {
        let cancelled = false
        let stream = null
        setStatus('starting')
        const video = requestedId ? { deviceId: { exact: requestedId }, ...RESOLUTION } : { facingMode: { ideal: 'environment' }, ...RESOLUTION }

        navigator.mediaDevices
            .getUserMedia({ video, audio: false })
            .then(async (s) => {
                stream = s
                if (cancelled) return s.getTracks().forEach((t) => t.stop())
                const el = videoRef.current
                el.srcObject = s
                await el.play().catch(() => {})
                const settings = s.getVideoTracks()[0]?.getSettings() || {}
                // Selfie/webcam previews are mirrored so moving the device feels natural; saved photos never are.
                setMirrored(settings.facingMode !== 'environment')
                setActiveId(settings.deviceId || null)
                setStatus('live')
                // Device labels are only exposed once permission has been granted.
                const devices = await navigator.mediaDevices.enumerateDevices()
                if (!cancelled) setCameras(devices.filter((d) => d.kind === 'videoinput'))
            })
            .catch((err) => {
                if (cancelled) return
                setError(describeError(err))
                setStatus('error')
            })

        return () => {
            cancelled = true
            stream?.getTracks().forEach((t) => t.stop())
            if (videoRef.current) videoRef.current.srcObject = null
        }
    }, [requestedId, attempt])

    const capture = () => {
        const video = videoRef.current
        if (status !== 'live' || left <= 0 || !video?.videoWidth) return
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        canvas.getContext('2d').drawImage(video, 0, 0)
        setFlash(true)
        setTimeout(() => setFlash(false), 150)
        canvas.toBlob(
            (blob) => {
                if (!blob) return
                const file = new File([blob], `camera-${stamp()}-${++shotNo.current}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
                setShots((s) => (s.length >= remaining ? s : [...s, { file, url: URL.createObjectURL(blob) }]))
            },
            'image/jpeg',
            0.92,
        )
    }

    const removeShot = (i) =>
        setShots((s) => {
            URL.revokeObjectURL(s[i].url)
            return s.filter((_, j) => j !== i)
        })

    const switchCamera = () => {
        const ids = cameras.map((c) => c.deviceId)
        setRequestedId(ids[(ids.indexOf(activeId) + 1) % ids.length])
    }

    const add = () => {
        onAdd(shots.map((s) => s.file))
        onClose()
    }

    return createPortal(
        <dialog
            ref={dialogRef}
            aria-labelledby="camera-title"
            onClose={onClose}
            className="m-0 h-[100dvh] max-h-none w-full max-w-none bg-ink-950 p-0 text-zinc-100 backdrop:bg-black/80 backdrop:backdrop-blur-sm sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-3rem)] sm:max-w-3xl sm:rounded-2xl sm:border sm:border-white/10"
        >
            <div className="flex h-full flex-col sm:h-auto">
                <header className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
                    <div>
                        <h2 id="camera-title" className="text-sm font-semibold text-zinc-50">
                            Take photos
                        </h2>
                        <p className="text-xs text-zinc-500">
                            {left > 0 ? `${left} more photo${left === 1 ? '' : 's'} allowed` : 'Photo limit reached'}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-full p-2 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100" aria-label="Cancel and close camera">
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="relative min-h-0 flex-1 bg-black sm:aspect-video sm:max-h-[60dvh] sm:flex-none">
                    <video ref={videoRef} autoPlay playsInline muted className={`h-full w-full object-contain ${mirrored ? '-scale-x-100' : ''} ${status === 'live' ? '' : 'invisible'}`} />

                    {status === 'starting' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-zinc-400">
                            <LoaderCircle className="h-6 w-6 animate-spin text-brand-300" aria-hidden />
                            Starting camera…
                        </div>
                    )}

                    {status === 'error' && (
                        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                            <CameraOff className="h-8 w-8 text-rose-300" aria-hidden />
                            <p className="max-w-sm text-sm text-zinc-300">{error}</p>
                            <button type="button" className="btn-secondary" onClick={() => setAttempt((a) => a + 1)}>
                                Try again
                            </button>
                        </div>
                    )}

                    <div className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${flash ? 'opacity-70' : 'opacity-0'}`} aria-hidden />
                </div>

                <div className="border-t border-white/[0.06] px-4 py-3">
                    {shots.length > 0 ? (
                        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Photos taken">
                            {shots.map((s, i) => (
                                <li key={s.url} className="relative h-14 w-14 flex-none overflow-hidden rounded-lg border border-white/10">
                                    <img src={s.url} alt={`Camera photo ${i + 1}`} className="h-full w-full object-cover" />
                                    <button
                                        type="button"
                                        onClick={() => removeShot(i)}
                                        className="absolute right-0.5 top-0.5 rounded-full bg-ink-950/80 p-0.5 text-zinc-200 hover:bg-rose-500 hover:text-white"
                                        aria-label={`Discard camera photo ${i + 1}`}
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-xs text-zinc-500">Fill the frame with the device in good light. Take one photo per side, plus close-ups of any damage.</p>
                    )}
                </div>

                <footer className="grid grid-cols-3 items-center gap-3 border-t border-white/[0.06] px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <div>
                        {cameras.length > 1 && (
                            <button type="button" onClick={switchCamera} disabled={status === 'starting'} className="btn-ghost px-3" aria-label="Switch camera">
                                <SwitchCamera className="h-5 w-5" aria-hidden />
                                <span className="hidden sm:inline">Switch</span>
                            </button>
                        )}
                    </div>
                    <div className="flex justify-center">
                        <button
                            ref={shutterRef}
                            type="button"
                            onClick={capture}
                            disabled={status !== 'live' || left <= 0}
                            className="h-16 w-16 rounded-full border-4 border-white/90 bg-white/20 transition hover:bg-white/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950"
                            aria-label="Take photo"
                        />
                    </div>
                    <div className="flex justify-end">
                        <button type="button" onClick={add} disabled={!shots.length} className="btn-primary px-3 sm:px-4">
                            <Check className="h-4 w-4" aria-hidden />
                            {shots.length ? `Add ${shots.length}` : 'Add'}
                        </button>
                    </div>
                </footer>
            </div>
        </dialog>,
        document.body,
    )
}
