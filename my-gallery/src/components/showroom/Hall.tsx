import { Suspense } from 'react'
import { useTexture, Text } from '@react-three/drei'
import * as THREE from 'three'
import type { RoomSpec } from './layout'
import { GALLERY_H, DOOR_W, DOOR_H, WALL_THICKNESS } from './layout'

// ── Palette ───────────────────────────────────────────────────────────
const WALL_COLOR    = '#f8f7f4'   // matte white with warm hint
const FLOOR_COLOR   = '#d4cfc8'   // pale limestone
const GROUT_COLOR   = '#bfbab2'   // grout lines
const CEIL_COLOR    = '#f5f4f1'
const SKIRTING_COLOR = '#1a1a1a'  // thin black skirting board
const SKYLIGHT_COLOR = '#e8f0ff'  // cool daylight panel
const BENCH_COLOR   = '#111111'
const PLINTH_COLOR  = '#e8e6e2'

const SKIRTING_H    = 0.08
const SKIRTING_D    = 0.025
const GROUT_SIZE    = 0.03
const TILE_SIZE     = 0.6         // floor tile width/length

// ── Tiled floor (approximated with grout-line planes) ─────────────────
function TiledFloor({ width, length, cx, cz }: { width: number; length: number; cx: number; cz: number }) {
  return (
    <group>
      {/* Base stone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color={FLOOR_COLOR} roughness={0.75} metalness={0.02} />
      </mesh>
      {/* Grout grid: horizontal lines */}
      {Array.from({ length: Math.ceil(length / TILE_SIZE) + 1 }, (_, i) => {
        const z = cz + length / 2 - i * TILE_SIZE
        return (
          <mesh key={`gh-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.001, z]}>
            <planeGeometry args={[width, GROUT_SIZE]} />
            <meshStandardMaterial color={GROUT_COLOR} roughness={1} />
          </mesh>
        )
      })}
      {/* Grout grid: vertical lines */}
      {Array.from({ length: Math.ceil(width / TILE_SIZE) + 1 }, (_, i) => {
        const x = cx - width / 2 + i * TILE_SIZE
        return (
          <mesh key={`gv-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.001, cz]}>
            <planeGeometry args={[GROUT_SIZE, length]} />
            <meshStandardMaterial color={GROUT_COLOR} roughness={1} />
          </mesh>
        )
      })}
    </group>
  )
}

// ── Low bench ─────────────────────────────────────────────────────────
function Bench({ z, width = 1.6 }: { z: number; width?: number }) {
  return (
    <group position={[0, 0, z]}>
      {/* Seat */}
      <mesh position={[0, 0.44, 0]}>
        <boxGeometry args={[width, 0.05, 0.38]} />
        <meshStandardMaterial color={BENCH_COLOR} roughness={0.3} metalness={0.0} />
      </mesh>
      {/* Left leg */}
      <mesh position={[-width / 2 + 0.12, 0.21, 0]}>
        <boxGeometry args={[0.04, 0.42, 0.38]} />
        <meshStandardMaterial color={BENCH_COLOR} roughness={0.3} />
      </mesh>
      {/* Right leg */}
      <mesh position={[width / 2 - 0.12, 0.21, 0]}>
        <boxGeometry args={[0.04, 0.42, 0.38]} />
        <meshStandardMaterial color={BENCH_COLOR} roughness={0.3} />
      </mesh>
    </group>
  )
}

// ── Rotunda plinth (empty turntable pedestal) ─────────────────────────
function Plinth({ z }: { z: number }) {
  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.35, 0.4, 1.0, 32]} />
        <meshStandardMaterial color={PLINTH_COLOR} roughness={0.6} metalness={0.0} />
      </mesh>
      {/* Top cap */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.01, 0]}>
        <circleGeometry args={[0.35, 32]} />
        <meshStandardMaterial color={PLINTH_COLOR} roughness={0.5} metalness={0.0} />
      </mesh>
    </group>
  )
}

// ── Skylight panel ────────────────────────────────────────────────────
function SkylightPanel({ width, length, cx, cz, h }: {
  width: number; length: number; cx: number; cz: number; h: number
}) {
  const panelW = Math.min(width * 0.5, 2.0)
  const panelL = length * 0.6
  return (
    <group>
      {/* Recessed panel (slightly below ceiling) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, h - 0.01, cz]}>
        <planeGeometry args={[panelW, panelL]} />
        <meshStandardMaterial
          color={SKYLIGHT_COLOR}
          emissive={SKYLIGHT_COLOR}
          emissiveIntensity={0.6}
          roughness={1}
          side={THREE.FrontSide}
        />
      </mesh>
      {/* Rim (white plane slightly above skylight) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, h, cz]}>
        <planeGeometry args={[panelW + 0.08, panelL + 0.08]} />
        <meshStandardMaterial color={CEIL_COLOR} roughness={1} />
      </mesh>
    </group>
  )
}

// ── Skirting boards for a rectangular room ────────────────────────────
function SkirtingBoards({ width, length, cx, cz }: {
  width: number; length: number; cx: number; cz: number
}) {
  const hw = width / 2
  const hl = length / 2
  const y  = SKIRTING_H / 2
  return (
    <group>
      {/* Left wall */}
      <mesh position={[-hw + SKIRTING_D / 2, y, cz]}>
        <boxGeometry args={[SKIRTING_D, SKIRTING_H, length]} />
        <meshStandardMaterial color={SKIRTING_COLOR} roughness={0.5} />
      </mesh>
      {/* Right wall */}
      <mesh position={[hw - SKIRTING_D / 2, y, cz]}>
        <boxGeometry args={[SKIRTING_D, SKIRTING_H, length]} />
        <meshStandardMaterial color={SKIRTING_COLOR} roughness={0.5} />
      </mesh>
      {/* Front wall */}
      <mesh position={[cx, y, cz + hl]}>
        <boxGeometry args={[width, SKIRTING_H, SKIRTING_D]} />
        <meshStandardMaterial color={SKIRTING_COLOR} roughness={0.5} />
      </mesh>
      {/* Back wall */}
      <mesh position={[cx, y, cz - hl]}>
        <boxGeometry args={[width, SKIRTING_H, SKIRTING_D]} />
        <meshStandardMaterial color={SKIRTING_COLOR} roughness={0.5} />
      </mesh>
    </group>
  )
}

// ── Lobby logo on the back wall ───────────────────────────────────────
function LobbyBackWall({ z, width, height }: { z: number; width: number; height: number }) {
  return (
    <group>
      {/* Back wall plane */}
      <mesh position={[0, height / 2, z]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
      </mesh>
      {/* Logo as text fallback (shown if SVG texture fails) */}
      <Suspense fallback={null}>
        <LobbyLogo z={z} height={height} />
      </Suspense>
    </group>
  )
}

function LobbyLogo({ z, height }: { z: number; height: number }) {
  const tex = useTexture('/FS_logo.svg')
  tex.colorSpace = THREE.SRGBColorSpace
  return (
    <mesh position={[0, height * 0.6, z + 0.01]}>
      <planeGeometry args={[1.2, 1.2]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  )
}

// ── Thick doorway with walls ──────────────────────────────────────────
// Renders the partition wall at z=wallZ with a doorway cutout.
// The partition is WALL_THICKNESS deep on the -Z side (entering next room).
function DoorwayWall({ z, roomWidth, xOffset }: {
  z: number; roomWidth: number; xOffset: number
}) {
  const hw     = roomWidth / 2
  const leftW  = hw + xOffset - DOOR_W / 2    // left panel width
  const rightW = hw - xOffset - DOOR_W / 2    // right panel width
  const topH   = GALLERY_H - DOOR_H

  // depth of the wall (jamb) on each side
  const d = WALL_THICKNESS

  return (
    <group>
      {/* Left panel */}
      {leftW > 0 && (
        <mesh position={[-(hw - leftW / 2), GALLERY_H / 2, z - d / 2]}>
          <boxGeometry args={[leftW, GALLERY_H, d]} />
          <meshStandardMaterial color={WALL_COLOR} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* Right panel */}
      {rightW > 0 && (
        <mesh position={[hw - rightW / 2, GALLERY_H / 2, z - d / 2]}>
          <boxGeometry args={[rightW, GALLERY_H, d]} />
          <meshStandardMaterial color={WALL_COLOR} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* Transom above door */}
      <mesh position={[xOffset, DOOR_H + topH / 2, z - d / 2]}>
        <boxGeometry args={[DOOR_W, topH, d]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Left jamb */}
      <mesh position={[xOffset - DOOR_W / 2 - d / 2, DOOR_H / 2, z - d / 2]}>
        <boxGeometry args={[d, DOOR_H, d]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
      </mesh>
      {/* Right jamb */}
      <mesh position={[xOffset + DOOR_W / 2 + d / 2, DOOR_H / 2, z - d / 2]}>
        <boxGeometry args={[d, DOOR_H, d]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
      </mesh>
    </group>
  )
}

// ── Rotunda room (approximated as a large-sided polygon) ──────────────
function RotundaRoom({ room }: { room: RoomSpec }) {
  const radius = room.width / 2
  const h      = room.height
  const cz     = (room.zNear + room.zFar) / 2
  const segments = 24

  return (
    <group>
      <ambientLight intensity={0.6} />
      <pointLight position={[0, h - 0.5, cz]} intensity={80} distance={16} decay={2} color="#f0f4ff" />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, cz]}>
        <circleGeometry args={[radius + 0.5, segments]} />
        <meshStandardMaterial color={FLOOR_COLOR} roughness={0.75} metalness={0.02} />
      </mesh>

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, cz]}>
        <circleGeometry args={[radius + 0.5, segments]} />
        <meshStandardMaterial color={CEIL_COLOR} roughness={1} />
      </mesh>

      {/* Curved wall (open cylinder) */}
      <mesh position={[0, h / 2, cz]}>
        <cylinderGeometry args={[radius, radius, h, segments, 1, true]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} side={THREE.BackSide} />
      </mesh>

      {/* Oculus — glowing ring on ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h - 0.01, cz]}>
        <ringGeometry args={[0.6, 1.4, 32]} />
        <meshStandardMaterial color={SKYLIGHT_COLOR} emissive={SKYLIGHT_COLOR} emissiveIntensity={1.2} />
      </mesh>

      {/* Plinth */}
      <Plinth z={cz} />
    </group>
  )
}

// ── Single gallery/salon/lobby room ───────────────────────────────────
function GalleryRoom({ room, isFirst, isLast }: {
  room: RoomSpec
  isFirst: boolean
  isLast: boolean
}) {
  const len = room.zNear - room.zFar
  const w   = room.width
  const h   = room.height
  const cz  = (room.zNear + room.zFar) / 2
  const hw  = w / 2

  const benchZ = cz

  return (
    <group>
      {/* Lighting: soft ambient + directional from ceiling */}
      <pointLight position={[0, h - 0.3, cz - len * 0.25]} intensity={40} distance={10} decay={2} color="#fff8f0" />
      <pointLight position={[0, h - 0.3, cz + len * 0.25]} intensity={40} distance={10} decay={2} color="#fff8f0" />

      {/* Floor */}
      <TiledFloor width={w} length={len} cx={0} cz={cz} />

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, cz]}>
        <planeGeometry args={[w, len]} />
        <meshStandardMaterial color={CEIL_COLOR} roughness={1} />
      </mesh>

      {/* Skylight */}
      <SkylightPanel width={w} length={len} cx={0} cz={cz} h={h} />

      {/* Side walls — DoubleSide so they're visible from both inside and through doorways */}
      <mesh rotation={[0, Math.PI / 2, 0]} position={[-hw, h / 2, cz]}>
        <planeGeometry args={[len, h]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[0, -Math.PI / 2, 0]} position={[hw, h / 2, cz]}>
        <planeGeometry args={[len, h]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Back wall (zFar end, only if last gallery) */}
      {isLast && (
        <mesh position={[0, h / 2, room.zFar]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
        </mesh>
      )}

      {/* Front wall of first gallery (facing back into the lobby) */}
      {isFirst && (
        <mesh position={[0, h / 2, room.zNear]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
        </mesh>
      )}

      {/* Skirting boards */}
      <SkirtingBoards width={w} length={len} cx={0} cz={cz} />

      {/* Bench (gallery/salon only) */}
      {room.type !== 'lobby' && <Bench z={benchZ} />}

      {/* Doorway to next room */}
      {room.exitDoor && (
        <DoorwayWall z={room.zFar} roomWidth={w} xOffset={room.exitDoor.xOffset} />
      )}
    </group>
  )
}

// ── Lobby room ────────────────────────────────────────────────────────
function LobbyRoom({ room }: { room: RoomSpec }) {
  const len = room.zNear - room.zFar
  const w   = room.width
  const h   = room.height
  const cz  = (room.zNear + room.zFar) / 2
  const hw  = w / 2

  return (
    <group>
      <pointLight position={[0, h - 0.4, cz]} intensity={60} distance={14} decay={2} color="#fff8f0" />

      {/* Floor */}
      <TiledFloor width={w} length={len} cx={0} cz={cz} />

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, cz]}>
        <planeGeometry args={[w, len]} />
        <meshStandardMaterial color={CEIL_COLOR} roughness={1} />
      </mesh>

      {/* Skylight */}
      <SkylightPanel width={w} length={len} cx={0} cz={cz} h={h} />

      {/* Side walls */}
      <mesh rotation={[0, Math.PI / 2, 0]} position={[-hw, h / 2, cz]}>
        <planeGeometry args={[len, h]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
      </mesh>
      <mesh rotation={[0, -Math.PI / 2, 0]} position={[hw, h / 2, cz]}>
        <planeGeometry args={[len, h]} />
        <meshStandardMaterial color={WALL_COLOR} roughness={0.9} />
      </mesh>

      {/* Entrance wall (open — player walks in from z>0, so no wall here needed) */}

      {/* Back wall with logo */}
      <LobbyBackWall z={room.zFar} width={w} height={h} />

      {/* Instagram handle */}
      <Text
        position={[0, h * 0.38, room.zFar + 0.015]}
        fontSize={0.07}
        color="#888880"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.12}
      >
        @fadli.02
      </Text>

      {/* Skirting */}
      <SkirtingBoards width={w} length={len} cx={0} cz={cz} />

      {/* Doorway to first gallery */}
      {room.exitDoor && (
        <DoorwayWall z={room.zFar} roomWidth={w} xOffset={room.exitDoor.xOffset} />
      )}
    </group>
  )
}

// ── Hall (top-level) ──────────────────────────────────────────────────
interface HallProps {
  rooms:            RoomSpec[]
  visitorRoomIndex: number
}

export default function Hall({ rooms, visitorRoomIndex }: HallProps) {
  if (rooms.length === 0) return null

  // Only render rooms within 1 of the visitor's current room
  const visibleRooms = rooms.filter(r => Math.abs(r.index - visitorRoomIndex) <= 1)

  return (
    <>
      <ambientLight intensity={1.2} />

      {visibleRooms.map(room => {
        if (room.type === 'rotunda') {
          return <RotundaRoom key={room.index} room={room} />
        }
        if (room.type === 'lobby') {
          return <LobbyRoom key={room.index} room={room} />
        }
        // gallery / salon
        const isFirst = room.index === 1  // first room after lobby
        const isLast  = !rooms.some(r => r.index === room.index + 1 && r.type !== 'rotunda')
        return (
          <GalleryRoom
            key={room.index}
            room={room}
            isFirst={isFirst}
            isLast={isLast}
          />
        )
      })}
    </>
  )
}
