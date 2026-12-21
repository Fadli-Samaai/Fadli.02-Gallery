import {
  useState, useCallback, useMemo, useRef, useEffect,
  startTransition,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useProgress, useTexture } from '@react-three/drei'
import { Link } from 'react-router-dom'
import * as THREE from 'three'
import { usePhotos } from '../../lib/usePhotos'
import { computeLayout, EYE_HEIGHT } from './layout'
import type { PlacedPhoto } from './layout'
import Hall from './Hall'
import Artwork from './Artwork'
import Player, { type RoomBounds } from './Player'
import Lightbox from '../Lightbox'
import { detectQuality, reducedMotion } from './quality'

const quality = detectQuality()

const VIEW_DIST = 1.5

interface GlideTarget {
  pos: [number, number, number]
  yaw: number
}

function getGlideTarget(placed: PlacedPhoto): GlideTarget {
  const { wallSide, position } = placed
  return wallSide === 'left'
    ? { pos: [position[0] + VIEW_DIST, EYE_HEIGHT, position[2]], yaw:  Math.PI / 2 }
    : { pos: [position[0] - VIEW_DIST, EYE_HEIGHT, position[2]], yaw: -Math.PI / 2 }
}

// ── Camera glide ──────────────────────────────────────────────────────
function GlideController({
  target,
  lookRef,
  onArrived,
}: {
  target: GlideTarget | null
  lookRef: { current: { yaw: number; pitch: number } }
  onArrived: () => void
}) {
  const { camera }    = useThree()
  const arrivedRef    = useRef(false)
  const prevTargetRef = useRef<GlideTarget | null>(null)

  useFrame((_, delta) => {
    if (!target) return
    if (target !== prevTargetRef.current) {
      prevTargetRef.current = target
      arrivedRef.current    = false
      if (reducedMotion) {
        camera.position.set(...target.pos)
        lookRef.current.yaw   = target.yaw
        lookRef.current.pitch = 0
        arrivedRef.current    = true
        onArrived()
        return
      }
    }
    if (arrivedRef.current) return

    const alpha = 1 - Math.exp(-delta * 2.5)
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, target.pos[0], alpha)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, target.pos[1], alpha)
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, target.pos[2], alpha)

    let dyaw = target.yaw - lookRef.current.yaw
    while (dyaw >  Math.PI) dyaw -= 2 * Math.PI
    while (dyaw < -Math.PI) dyaw += 2 * Math.PI
    lookRef.current.yaw   += dyaw * alpha
    lookRef.current.pitch  = THREE.MathUtils.lerp(lookRef.current.pitch, 0, alpha)

    const dist = Math.hypot(
      camera.position.x - target.pos[0],
      camera.position.z - target.pos[2],
    )
    if (dist < 0.05 && Math.abs(dyaw) < 0.02) {
      arrivedRef.current = true
      onArrived()
    }
  })
  return null
}

// ── Camera position tracker (room + Z) ───────────────────────────────
function CameraTracker({
  onRoomChange,
  onZChange,
  rooms,
}: {
  onRoomChange: (roomIndex: number) => void
  onZChange:    (z: number) => void
  rooms:        Array<{ index: number; zNear: number; zFar: number }>
}) {
  const lastRoom = useRef(-1)
  const lastZ    = useRef(999)

  useFrame(({ camera }) => {
    const z = camera.position.z

    // Z change — coarse trigger for other uses
    if (Math.abs(z - lastZ.current) > 0.5) {
      lastZ.current = z
      onZChange(z)
    }

    // Room detection
    const room = rooms.find(r => z <= r.zNear + 0.1 && z >= r.zFar - 0.1)
    const idx  = room?.index ?? lastRoom.current
    if (idx !== lastRoom.current) {
      lastRoom.current = idx
      onRoomChange(idx)
    }
  })
  return null
}

// ── Texture loading progress ──────────────────────────────────────────
function ProgressTracker({ onActiveChange }: { onActiveChange: (active: boolean) => void }) {
  const { active } = useProgress()
  const prevRef    = useRef(active)
  useEffect(() => {
    if (active !== prevRef.current) {
      prevRef.current = active
      onActiveChange(active)
    }
  }, [active, onActiveChange])
  return null
}

// ── Preloader: fires useTexture.preload for target URL ────────────────
// Must be inside Canvas (drei context).
function Preloader({ url, onReady }: { url: string; onReady: () => void }) {
  useEffect(() => {
    useTexture.preload(url)
    // Poll drei's internal cache until image is decoded
    let raf: number
    function check() {
      try {
        // useTexture throws synchronously if not cached yet;
        // THREE.Cache stores the image once loaded.
        const img = THREE.Cache.get(url) as HTMLImageElement | undefined
        if (img && img.complete) { onReady(); return }
      } catch { /* not ready */ }
      raf = requestAnimationFrame(check)
    }
    check()
    return () => cancelAnimationFrame(raf)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])
  return null
}

function isWebGLSupported(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')))
  } catch { return false }
}

// ── Enter screen ──────────────────────────────────────────────────────
function EnterScreen({ onEnter, loading }: { onEnter: () => void; loading: boolean }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm select-none">
      <p className="text-white/40 tracking-[0.5em] uppercase text-[10px] mb-3">Fadli.02</p>
      <h1 className="text-white text-2xl font-light tracking-[0.25em] uppercase mb-14">Gallery</h1>

      <div className="text-white/35 text-[10px] tracking-[0.2em] uppercase space-y-2 text-center mb-14">
        <p className="hidden sm:block">WASD to walk · Mouse to look</p>
        <p className="hidden sm:block">Click a photo to approach it</p>
        <p className="sm:hidden">Drag to look · Tap a photo to open it</p>
      </div>

      <button
        onClick={onEnter}
        disabled={loading}
        className="text-white border border-white/25 px-10 py-3 tracking-[0.3em] uppercase text-[11px] hover:bg-white hover:text-black transition-all duration-300 disabled:opacity-40 disabled:cursor-wait"
      >
        {loading ? 'Loading…' : 'Enter'}
      </button>

      {loading && (
        <div className="flex gap-2 mt-6">
          {[0, 150, 300].map(delay => (
            <div
              key={delay}
              className="w-1 h-1 rounded-full bg-white/35 animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      )}

      <Link
        to="/grid"
        className="mt-8 text-white/30 hover:text-white/60 text-[10px] tracking-[0.2em] uppercase transition-colors"
      >
        View as grid →
      </Link>
    </div>
  )
}

// ── HUD ───────────────────────────────────────────────────────────────
function Hud({
  showCrosshair,
  texLoading,
  glideLoading,
  focusedIndex,
  onPrev,
  onNext,
  onViewFull,
  onDismiss,
  onBackToStart,
  inRotunda,
}: {
  showCrosshair: boolean
  texLoading:    boolean
  glideLoading:  boolean
  focusedIndex:  number | null
  onPrev:        () => void
  onNext:        () => void
  onViewFull:    () => void
  onDismiss:     () => void
  onBackToStart: () => void
  inRotunda:     boolean
}) {
  return (
    <>
      {showCrosshair && (
        <div className="pointer-events-none absolute inset-0 hidden sm:flex items-center justify-center z-10">
          <div className="w-1.5 h-1.5 rounded-full bg-white/70 shadow-[0_0_6px_rgba(0,0,0,0.6)]" />
        </div>
      )}

      {(texLoading || glideLoading) && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
          <div className="w-1 h-1 rounded-full bg-white/50 animate-pulse" />
          <span className="text-white/35 text-[9px] tracking-[0.3em] uppercase">
            {glideLoading ? 'Loading photo…' : 'Loading'}
          </span>
        </div>
      )}

      <div className="absolute bottom-6 right-6 z-20">
        <Link
          to="/grid"
          className="text-white/40 hover:text-white text-[10px] tracking-[0.2em] uppercase transition-colors"
        >
          Grid view
        </Link>
      </div>

      {inRotunda && (
        <div className="absolute bottom-6 left-6 z-20">
          <button
            onClick={onBackToStart}
            className="text-white/40 hover:text-white text-[10px] tracking-[0.2em] uppercase transition-colors"
          >
            ← Back to start
          </button>
        </div>
      )}

      {focusedIndex !== null && (
        <>
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-6">
            <button
              onClick={onPrev}
              className="text-white/50 hover:text-white text-[10px] tracking-[0.2em] uppercase transition-colors"
            >
              ← Prev
            </button>
            <button
              onClick={onViewFull}
              className="text-white border border-white/30 px-6 py-2 text-[10px] tracking-[0.2em] uppercase hover:bg-white hover:text-black transition-all"
            >
              View Full
            </button>
            <button
              onClick={onNext}
              className="text-white/50 hover:text-white text-[10px] tracking-[0.2em] uppercase transition-colors"
            >
              Next →
            </button>
          </div>

          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20">
            <button
              onClick={onDismiss}
              className="text-white/30 hover:text-white/60 text-[10px] tracking-[0.2em] uppercase transition-colors"
            >
              ESC · roam freely
            </button>
          </div>
        </>
      )}
    </>
  )
}

// ── Main ──────────────────────────────────────────────────────────────
export default function Showroom() {
  const [webglOk]       = useState(isWebGLSupported)
  const [entered,       setEntered]       = useState(false)
  const [contextLost,   setContextLost]   = useState(false)
  const [, setCameraZ]       = useState(1.5)
  const [visitorRoom,   setVisitorRoom]   = useState(0)
  const [focusedIndex,  setFocusedIndex]  = useState<number | null>(null)
  const [lightboxOpen,  setLightboxOpen]  = useState(false)
  const [gliding,       setGliding]       = useState(false)
  const [texLoading,    setTexLoading]    = useState(false)
  // Prev/Next pre-load: URL to pre-load before gliding
  const [preloadUrl,    setPreloadUrl]    = useState<string | null>(null)
  const [glideLoading,  setGlideLoading]  = useState(false)
  // Pending glide target while pre-loading
  const pendingGlide    = useRef<number | null>(null)

  const lookRef = useRef({ yaw: 0, pitch: 0 })

  const { photos, loading } = usePhotos()
  const layout = useMemo(() => computeLayout(photos), [photos])

  // Aggressively preload the first two gallery rooms' textures so they're
  // ready by the time the user walks from the lobby to the gallery (~2–3 s).
  useEffect(() => {
    layout.placed
      .filter(p => p.roomIndex <= 2)
      .forEach(p => useTexture.preload(p.textureUrl))
  }, [layout.placed])

  const glideTarget = useMemo(
    () => (focusedIndex !== null && !glideLoading
      ? getGlideTarget(layout.placed[focusedIndex])
      : null),
    [focusedIndex, layout.placed, glideLoading],
  )

  // Which photos are visible: rooms within ±1 of visitor
  const visibleSet = useMemo(() => {
    const s = new Set<number>()
    layout.placed.forEach((p, i) => {
      if (Math.abs(p.roomIndex - visitorRoom) <= 1) s.add(i)
    })
    return s
  }, [layout.placed, visitorRoom])

  const handleEnter        = useCallback(() => setEntered(true), [])
  const handleContextLost  = useCallback(() => setContextLost(true), [])
  const handleGlideArrived = useCallback(() => setGliding(false), [])
  const handleTexActive    = useCallback((active: boolean) => setTexLoading(active), [])

  // Kick off glide to index (without pre-load)
  const startGlide = useCallback((index: number) => {
    setFocusedIndex(index)
    setGliding(true)
    setGlideLoading(false)
    setPreloadUrl(null)
  }, [])

  // Pre-load target, then glide
  const preloadAndGlide = useCallback((index: number) => {
    const url = layout.placed[index]?.textureUrl
    if (!url) return

    // Check if already in drei's texture cache via THREE.Cache
    const cached = THREE.Cache.get(url) as HTMLImageElement | undefined
    if (cached?.complete) {
      startGlide(index)
      return
    }

    pendingGlide.current = index
    setGlideLoading(true)
    setPreloadUrl(url)
  }, [layout.placed, startGlide])

  const handlePreloadReady = useCallback(() => {
    if (pendingGlide.current === null) return
    const idx = pendingGlide.current
    pendingGlide.current = null
    startGlide(idx)
  }, [startGlide])

  const handleArtworkClick = useCallback((index: number) => {
    if (gliding || glideLoading) return
    if (lightboxOpen) { setLightboxOpen(false); return }
    if (focusedIndex === index) { setLightboxOpen(true); return }
    preloadAndGlide(index)
  }, [gliding, glideLoading, lightboxOpen, focusedIndex, preloadAndGlide])

  const handlePrev = useCallback(() => {
    if (focusedIndex === null || gliding || glideLoading) return
    const next = (focusedIndex - 1 + layout.placed.length) % layout.placed.length
    preloadAndGlide(next)
  }, [focusedIndex, gliding, glideLoading, layout.placed.length, preloadAndGlide])

  const handleNext = useCallback(() => {
    if (focusedIndex === null || gliding || glideLoading) return
    const next = (focusedIndex + 1) % layout.placed.length
    preloadAndGlide(next)
  }, [focusedIndex, gliding, glideLoading, layout.placed.length, preloadAndGlide])

  const handleDismiss = useCallback(() => {
    setFocusedIndex(null)
    setLightboxOpen(false)
    pendingGlide.current = null
    setGlideLoading(false)
    setPreloadUrl(null)
  }, [])

  const handleBackToStart = useCallback(() => {
    // Snap camera back to lobby start
    handleDismiss()
    // We'll signal via a ref that Player reads in useFrame
    // Simple approach: reset via camera position in next useFrame via a flag
    setEntered(false)
    setTimeout(() => setEntered(true), 50)
  }, [handleDismiss])

  const artworkHandlers = useMemo(
    () => layout.placed.map((_, i) => () => handleArtworkClick(i)),
    [layout.placed, handleArtworkClick],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !lightboxOpen && focusedIndex !== null) handleDismiss()
      if (e.key === 'Enter' && focusedIndex !== null && !lightboxOpen && !gliding && !glideLoading) {
        setLightboxOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxOpen, focusedIndex, gliding, glideLoading, handleDismiss])

  const inRotunda = useMemo(
    () => layout.rooms.find(r => r.index === visitorRoom)?.type === 'rotunda',
    [layout.rooms, visitorRoom],
  )

  const bounds: RoomBounds = layout.totalBounds
  const playerLocked = entered && !lightboxOpen
  const playerActive = playerLocked && !gliding && !glideLoading

  if (!webglOk || contextLost) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-gray-50 gap-6">
        <p className="text-gray-500 text-sm tracking-widest uppercase">
          {contextLost ? '3D context lost' : '3D not supported'}
        </p>
        <Link
          to="/grid"
          className="text-black border border-black/20 px-8 py-2 text-xs tracking-[0.2em] uppercase hover:bg-black hover:text-white transition-all"
        >
          View as grid
        </Link>
      </div>
    )
  }

  return (
    <div className="fixed inset-0" style={{ touchAction: 'none' }}>
      <Canvas
        camera={{ position: [0, 1.6, -4], fov: 75, near: 0.1, far: 300 }}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
        dpr={quality.dpr}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', handleContextLost)
        }}
      >
        <Hall
          rooms={layout.rooms}
          visitorRoomIndex={visitorRoom}
        />

        {layout.placed.map((a, i) => (
          <Artwork
            key={a.photo.id}
            placed={a}
            visible={visibleSet.has(i)}
            onClick={artworkHandlers[i]}
            maxTexSize={quality.maxTexSize}
          />
        ))}

        <Player
          bounds={bounds}
          active={playerActive}
          locked={playerLocked}
          lookRef={lookRef}
        />
        <GlideController
          target={glideTarget}
          lookRef={lookRef}
          onArrived={handleGlideArrived}
        />
        <CameraTracker
          rooms={layout.rooms}
          onRoomChange={setVisitorRoom}
          onZChange={setCameraZ}
        />
        <ProgressTracker onActiveChange={handleTexActive} />

        {/* Preloader lives inside Canvas for drei context */}
        {preloadUrl && (
          <Preloader url={preloadUrl} onReady={handlePreloadReady} />
        )}
      </Canvas>

      {!entered && <EnterScreen onEnter={handleEnter} loading={loading} />}

      {entered && !lightboxOpen && (
        <Hud
          showCrosshair={playerLocked}
          texLoading={texLoading}
          glideLoading={glideLoading}
          focusedIndex={focusedIndex}
          onPrev={handlePrev}
          onNext={handleNext}
          onViewFull={() => setLightboxOpen(true)}
          onDismiss={handleDismiss}
          onBackToStart={handleBackToStart}
          inRotunda={!!inRotunda}
        />
      )}

      {lightboxOpen && focusedIndex !== null && (
        <Lightbox
          photos={layout.placed.map(p => p.photo)}
          index={focusedIndex}
          onClose={() => setLightboxOpen(false)}
          onNavigate={(i) => {
            startTransition(() => setFocusedIndex(i))
          }}
        />
      )}
    </div>
  )
}
