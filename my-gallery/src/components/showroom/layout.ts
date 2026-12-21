import type { Photo } from '../../lib/usePhotos'
import { PHOTOS_PER_ROOM } from '../../config'

// ── Room dimensions ───────────────────────────────────────────────────
export const GALLERY_W  = 8.0   // gallery room width
export const GALLERY_H  = 4.5   // gallery room height
export const LOBBY_W    = 10.0
export const LOBBY_H    = 5.5
export const LOBBY_LEN  = 8.0
export const ROTUNDA_R  = 5.0   // radius for bound computation
export const ROTUNDA_H  = 6.0
export const EYE_HEIGHT = 1.6

// Keep old exports so Hall.tsx still compiles during migration
export const ROOM_WIDTH  = GALLERY_W
export const ROOM_HEIGHT = GALLERY_H

// ── Artwork placement constants ───────────────────────────────────────
const FRAME_SPACING  = 2.0   // centre-to-centre along Z
const ENTRY_MARGIN   = 2.0   // space from room entry to first frame centre
const EXIT_MARGIN    = 2.5   // space from last frame centre to room exit
const WALL_INSET     = 0.05  // frame sits this far in front of wall plane

// ── Doorway dimensions ────────────────────────────────────────────────
export const DOOR_W         = 2.4
export const DOOR_H         = 3.2
export const WALL_THICKNESS = 0.3
// Alternating doorway X offsets (from room centre, positive = right)
const DOOR_OFFSETS = [1.2, -1.2]

// ── Frame sizing ──────────────────────────────────────────────────────
const TARGET_LONG = 1.1
const MAX_H       = 1.4
const MAX_W       = 1.6

export type RoomType = 'lobby' | 'gallery' | 'salon' | 'rotunda'

export interface Doorway {
  xOffset: number   // X centre of opening
  width:   number
  height:  number
}

export interface RoomSpec {
  index:   number
  type:    RoomType
  zNear:   number   // near (entrance) edge, larger Z
  zFar:    number   // far (exit) edge, smaller Z
  width:   number
  height:  number
  exitDoor?: Doorway   // doorway at the zFar end into the next room
}

export interface PlacedPhoto {
  photo:       Photo
  bayNumber:   number
  wallSide:    'left' | 'right'
  roomIndex:   number
  position:    [number, number, number]
  frameWidth:  number
  frameHeight: number
  textureUrl:  string
}

export interface LayoutResult {
  placed:      PlacedPhoto[]
  rooms:       RoomSpec[]
  totalBounds: { minX: number; maxX: number; minZ: number; maxZ: number }
}

function frameSize(photo: Photo): [number, number] {
  const ar = photo.width && photo.height ? photo.width / photo.height : 1.5
  let w: number, h: number
  if (ar >= 1) { w = TARGET_LONG; h = w / ar }
  else          { h = TARGET_LONG; w = h * ar }
  if (h > MAX_H) { h = MAX_H; w = h * ar }
  if (w > MAX_W) { w = MAX_W; h = w / ar }
  return [w, h]
}

export function computeLayout(photos: Photo[]): LayoutResult {
  const rooms:  RoomSpec[]    = []
  const placed: PlacedPhoto[] = []

  // ── Lobby ─────────────────────────────────────────────────────────
  const lobbyNear = 0
  const lobbyFar  = lobbyNear - LOBBY_LEN
  rooms.push({
    index:  0,
    type:   'lobby',
    zNear:  lobbyNear,
    zFar:   lobbyFar,
    width:  LOBBY_W,
    height: LOBBY_H,
    exitDoor: {
      xOffset: DOOR_OFFSETS[0],
      width:   DOOR_W,
      height:  DOOR_H,
    },
  })

  if (photos.length === 0) {
    // Rotunda with no galleries
    const rotNear = lobbyFar
    const rotFar  = rotNear - ROTUNDA_R * 2
    rooms.push({ index: 1, type: 'rotunda', zNear: rotNear, zFar: rotFar,
                 width: ROTUNDA_R * 2, height: ROTUNDA_H })
    return {
      placed,
      rooms,
      totalBounds: { minX: -LOBBY_W / 2 + 0.4, maxX: LOBBY_W / 2 - 0.4,
                     minZ: rotFar + 0.4, maxZ: lobbyNear - 0.3 },
    }
  }

  // ── Gallery rooms ─────────────────────────────────────────────────
  const numGalleries = Math.ceil(photos.length / PHOTOS_PER_ROOM)
  let zNear = lobbyFar
  let doorIdx = 0  // alternates which side the next exit door sits on

  for (let r = 0; r < numGalleries; r++) {
    const batch = photos.slice(r * PHOTOS_PER_ROOM, (r + 1) * PHOTOS_PER_ROOM)

    // Compute Z range from photo count
    const photosPerWall = Math.ceil(batch.length / 2)
    const roomLen = ENTRY_MARGIN + (photosPerWall - 1) * FRAME_SPACING + EXIT_MARGIN

    const type: RoomType = r % 2 === 0 ? 'gallery' : 'salon'
    const zFar  = zNear - roomLen
    const roomIndex = r + 1   // 0 is lobby

    const nextDoor: Doorway = {
      xOffset: DOOR_OFFSETS[(doorIdx + 1) % DOOR_OFFSETS.length],
      width:   DOOR_W,
      height:  DOOR_H,
    }
    doorIdx++

    rooms.push({
      index:  roomIndex,
      type,
      zNear,
      zFar,
      width:  GALLERY_W,
      height: GALLERY_H,
      exitDoor: r < numGalleries - 1 ? nextDoor : undefined,
    })

    // ── Place photos in this gallery ─────────────────────────────
    const hw = GALLERY_W / 2 - WALL_INSET
    for (let i = 0; i < batch.length; i++) {
      const photo    = batch[i]
      const side     = (i % 2 === 0 ? 'left' : 'right') as 'left' | 'right'
      const slotIdx  = Math.floor(i / 2)
      const z        = zNear - ENTRY_MARGIN - slotIdx * FRAME_SPACING
      const x        = side === 'left' ? -hw : hw
      const [fw, fh] = frameSize(photo)

      placed.push({
        photo,
        bayNumber:   r * PHOTOS_PER_ROOM + i + 1,
        wallSide:    side,
        roomIndex,
        position:    [x, EYE_HEIGHT, z],
        frameWidth:  fw,
        frameHeight: fh,
        textureUrl:  photo.image_url,
      })
    }

    zNear = zFar
  }

  // ── Rotunda ───────────────────────────────────────────────────────
  const rotNear = zNear
  const rotFar  = rotNear - ROTUNDA_R * 2.2
  rooms.push({
    index:  rooms.length,
    type:   'rotunda',
    zNear:  rotNear,
    zFar:   rotFar,
    width:  ROTUNDA_R * 2,
    height: ROTUNDA_H,
  })

  const last = rooms[rooms.length - 1]
  const widest = LOBBY_W / 2
  return {
    placed,
    rooms,
    totalBounds: {
      minX: -widest + 0.4,
      maxX:  widest - 0.4,
      minZ:  last.zFar  + 0.4,
      maxZ:  rooms[0].zNear - 0.3,
    },
  }
}
