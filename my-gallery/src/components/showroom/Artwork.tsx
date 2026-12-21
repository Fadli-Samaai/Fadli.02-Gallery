import { memo, Suspense, Component, useEffect, useRef, type ReactNode } from 'react'
import { useTexture, Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PlacedPhoto } from './layout'
import { reducedMotion } from './quality'

const FRAME_BORDER = 0.04   // thin black frame
const MAT_BORDER   = 0.06   // wide white mat
const LABEL_GAP    = 0.06   // gap between right frame edge and label
const LABEL_W      = 0.26
const LABEL_H      = 0.11
const FADE_SECS    = 0.3

interface Props {
  placed:     PlacedPhoto
  visible:    boolean
  onClick?:   () => void
  maxTexSize: number
}

// ── Error boundary ────────────────────────────────────────────────────
class TextureBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return null   // bare wall on error
    return this.props.children
  }
}

// ── Photo mesh with fade-in ───────────────────────────────────────────
function PhotoMesh({ fw, fh, url, maxTexSize }: {
  fw: number; fh: number; url: string; maxTexSize: number
}) {
  const tex     = useTexture(url)
  const matRef  = useRef<THREE.MeshBasicMaterial>(null)
  const opacity = useRef(reducedMotion ? 1 : 0)

  tex.colorSpace      = THREE.SRGBColorSpace
  tex.minFilter       = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true

  useEffect(() => {
    const img = tex.image
    if (!(img instanceof HTMLImageElement)) return
    const w = img.naturalWidth
    const h = img.naturalHeight
    if (!w || !h || (w <= maxTexSize && h <= maxTexSize)) return
    const scale = maxTexSize / Math.max(w, h)
    const cv    = document.createElement('canvas')
    cv.width    = Math.round(w * scale)
    cv.height   = Math.round(h * scale)
    cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height)
    tex.image       = cv
    tex.needsUpdate = true
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex])

  useFrame((_, delta) => {
    if (!matRef.current || opacity.current >= 1) return
    opacity.current = Math.min(1, opacity.current + delta / FADE_SECS)
    matRef.current.opacity = opacity.current
  })

  return (
    <mesh position={[0, 0, 0.018]}>
      <planeGeometry args={[fw, fh]} />
      <meshBasicMaterial
        ref={matRef}
        map={tex}
        transparent
        opacity={reducedMotion ? 1 : 0}
        toneMapped={false}
      />
    </mesh>
  )
}

// ── Wall label (white card, text, to the right of frame) ─────────────
function WallLabel({
  title, bayNumber, frameRightX, frameTopY,
}: {
  title: string; bayNumber: number; frameRightX: number; frameTopY: number
}) {
  const lx = frameRightX + LABEL_GAP + LABEL_W / 2
  const ly = frameTopY
  return (
    <group position={[lx, ly, 0.005]}>
      {/* White card */}
      <mesh>
        <planeGeometry args={[LABEL_W, LABEL_H]} />
        <meshStandardMaterial color="#f8f7f4" roughness={1} />
      </mesh>
      {/* Thin border */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[LABEL_W + 0.006, LABEL_H + 0.006]} />
        <meshStandardMaterial color="#cccccc" roughness={1} />
      </mesh>
      {/* Re-draw card on top */}
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[LABEL_W, LABEL_H]} />
        <meshStandardMaterial color="#f8f7f4" roughness={1} />
      </mesh>
      <Suspense fallback={null}>
        <Text
          position={[0, LABEL_H * 0.18, 0.004]}
          fontSize={0.018}
          color="#111111"
          anchorX="center"
          anchorY="middle"
          maxWidth={LABEL_W - 0.02}
          letterSpacing={0.04}
        >
          {title}
        </Text>
        <Text
          position={[0, -LABEL_H * 0.22, 0.004]}
          fontSize={0.013}
          color="#888880"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.06}
        >
          {`No. ${bayNumber}`}
        </Text>
      </Suspense>
    </group>
  )
}

function cleanTitle(raw: string | null): string {
  if (!raw) return ''
  return raw.replace(/\s*\(.*?\)\s*/g, '').replace(/[\[\]]/g, '').trim()
}

// ── Complete artwork (frame + photo + label) ──────────────────────────
// Only rendered after useTexture suspends and resolves.
function ArtworkContent({ placed, maxTexSize, onClick }: {
  placed: PlacedPhoto; maxTexSize: number; onClick?: () => void
}) {
  const { frameWidth: fw, frameHeight: fh, textureUrl, photo, bayNumber } = placed

  const frW = fw + FRAME_BORDER * 2
  const frH = fh + FRAME_BORDER * 2
  const matW = fw + MAT_BORDER * 2
  const matH = fh + MAT_BORDER * 2

  const title        = cleanTitle(photo.title)
  const frameRightX  = matW / 2   // right edge of outer mat in local space
  const frameTopY    = -matH / 4  // mid-height of frame, shifted down slightly

  return (
    <>
      {/* Drop shadow behind frame */}
      <mesh position={[0.015, -0.015, 0.001]}>
        <planeGeometry args={[frW + 0.04, frH + 0.04]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      {/* Black frame border */}
      <mesh position={[0, 0, 0.004]}>
        <planeGeometry args={[frW, frH]} />
        <meshStandardMaterial color="#0d0d0d" roughness={0.3} metalness={0.0} />
      </mesh>

      {/* White mat */}
      <mesh position={[0, 0, 0.010]}>
        <planeGeometry args={[matW, matH]} />
        <meshStandardMaterial color="#f5f5f0" roughness={1} />
      </mesh>

      {/* Photo (suspends until loaded) */}
      <PhotoMesh fw={fw} fh={fh} url={textureUrl} maxTexSize={maxTexSize} />

      {/* Wall label to the right */}
      {title && (
        <WallLabel
          title={title}
          bayNumber={bayNumber}
          frameRightX={frameRightX}
          frameTopY={frameTopY}
        />
      )}

      {/* Invisible click target */}
      <mesh position={[0, 0, 0.025]} onClick={onClick}>
        <planeGeometry args={[frW + 0.08, frH + 0.08]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

// ── Artwork wrapper (bare wall until loaded) ──────────────────────────
function Artwork({ placed, visible, onClick, maxTexSize }: Props) {
  const { wallSide, position } = placed
  const rotY = wallSide === 'left' ? Math.PI / 2 : -Math.PI / 2

  if (!visible) return null   // bare wall — don't even render the group

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <TextureBoundary>
        <Suspense fallback={null}>
          {/* null fallback = bare wall until texture resolves */}
          <ArtworkContent placed={placed} maxTexSize={maxTexSize} onClick={onClick} />
        </Suspense>
      </TextureBoundary>
    </group>
  )
}

export default memo(Artwork)
