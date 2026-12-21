import { useEffect, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export interface RoomBounds {
  minX: number; maxX: number
  minZ: number; maxZ: number
}

const SPEED       = 4             // m/s
const SENSITIVITY = 0.003         // radians per pixel
const MAX_PITCH   = Math.PI / 6   // ±30°
const EYE_HEIGHT  = 1.6

// Reused every frame to avoid GC pressure
const _dir   = new THREE.Vector3()
const _euler = new THREE.Euler(0, 0, 0, 'YXZ')

interface Props {
  bounds:  RoomBounds
  active:  boolean   // WASD movement + mouse look allowed
  locked:  boolean   // keep pointer locked (cursor hidden); separate from active so glide doesn't release lock
  lookRef: { current: { yaw: number; pitch: number } }
}

export default function Player({ bounds, active, locked, lookRef }: Props) {
  const { camera, gl } = useThree()

  const drag = useRef({ on: false, x: 0, y: 0 })
  const keys = useRef({ w: false, a: false, s: false, d: false })

  // Set initial camera state once
  useEffect(() => {
    camera.rotation.order = 'YXZ'
    camera.position.set(0, EYE_HEIGHT, -4)
    camera.rotation.set(0, 0, 0)
  }, [camera])

  // ── Pointer lock ──────────────────────────────────────────────────
  // Manages cursor hide and lock/unlock lifecycle.
  // Separate from the look/move effect so the cursor stays hidden during glide.
  useEffect(() => {
    const el = gl.domElement
    if (!locked) return

    // Request lock immediately when player becomes "locked"
    el.requestPointerLock?.()

    const onLockChange = () => {
      el.style.cursor = document.pointerLockElement === el ? 'none' : ''
    }

    // Clicking canvas while unlocked (e.g. after ESC) → re-lock
    const onCanvasClick = () => {
      if (document.pointerLockElement !== el) el.requestPointerLock?.()
    }

    // When locked, the browser freezes clientX/Y so R3F raycasts from the wrong
    // spot. Intercept the click in capture phase and re-dispatch it from the exact
    // canvas centre so R3F always raycasts from the crosshair.
    const interceptClick = (e: MouseEvent) => {
      if (document.pointerLockElement !== el) return
      if ((e as MouseEvent & { __centered?: boolean }).__centered) return
      e.stopImmediatePropagation()
      const rect = el.getBoundingClientRect()
      const ev = new MouseEvent('click', {
        bubbles: true, cancelable: true, button: 0,
        clientX: rect.left + rect.width  / 2,
        clientY: rect.top  + rect.height / 2,
      }) as MouseEvent & { __centered: boolean }
      ev.__centered = true
      el.dispatchEvent(ev)
    }

    document.addEventListener('pointerlockchange', onLockChange)
    el.addEventListener('click', onCanvasClick)
    el.addEventListener('click', interceptClick, true)   // capture phase

    return () => {
      document.removeEventListener('pointerlockchange', onLockChange)
      el.removeEventListener('click', onCanvasClick)
      el.removeEventListener('click', interceptClick, true)
      document.exitPointerLock?.()
      el.style.cursor = ''
    }
  }, [gl, locked])

  // ── Pointer-lock mouse look (desktop) ────────────────────────────
  // Only modifies lookRef when active (not during glide / lightbox).
  useEffect(() => {
    if (!active) return
    const el = gl.domElement
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== el) return
      lookRef.current.yaw   -= e.movementX * SENSITIVITY
      lookRef.current.pitch  = THREE.MathUtils.clamp(
        lookRef.current.pitch - e.movementY * SENSITIVITY,
        -MAX_PITCH, MAX_PITCH,
      )
    }
    document.addEventListener('mousemove', onMouseMove)
    return () => document.removeEventListener('mousemove', onMouseMove)
  }, [gl, active, lookRef])

  // ── Drag-to-look (mobile / pointer lock not supported) ───────────
  useEffect(() => {
    const el = gl.domElement
    const onDown = (e: PointerEvent) => {
      if (!active) return
      drag.current = { on: true, x: e.clientX, y: e.clientY }
      el.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      // Skip if pointer is locked — movementX/Y handled above
      if (!drag.current.on || document.pointerLockElement === el) return
      const dx = e.clientX - drag.current.x
      const dy = e.clientY - drag.current.y
      drag.current.x = e.clientX
      drag.current.y = e.clientY
      lookRef.current.yaw   -= dx * SENSITIVITY
      lookRef.current.pitch  = THREE.MathUtils.clamp(
        lookRef.current.pitch - dy * SENSITIVITY,
        -MAX_PITCH, MAX_PITCH,
      )
    }
    const onUp = () => { drag.current.on = false }

    el.addEventListener('pointerdown',   onDown)
    el.addEventListener('pointermove',   onMove)
    el.addEventListener('pointerup',     onUp)
    el.addEventListener('pointercancel', onUp)
    return () => {
      el.removeEventListener('pointerdown',   onDown)
      el.removeEventListener('pointermove',   onMove)
      el.removeEventListener('pointerup',     onUp)
      el.removeEventListener('pointercancel', onUp)
    }
  }, [gl, active, lookRef])

  // ── Keyboard ─────────────────────────────────────────────────────
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'w' || e.key === 'W') keys.current.w = true
      if (e.key === 'a' || e.key === 'A') keys.current.a = true
      if (e.key === 's' || e.key === 'S') keys.current.s = true
      if (e.key === 'd' || e.key === 'D') keys.current.d = true
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W') keys.current.w = false
      if (e.key === 'a' || e.key === 'A') keys.current.a = false
      if (e.key === 's' || e.key === 'S') keys.current.s = false
      if (e.key === 'd' || e.key === 'D') keys.current.d = false
    }
    const onBlur = () => { keys.current = { w: false, a: false, s: false, d: false } }

    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup',   onUp)
    window.addEventListener('blur',    onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup',   onUp)
      window.removeEventListener('blur',    onBlur)
    }
  }, [])

  // ── Prevent page scroll / bounce on touch ────────────────────────
  useEffect(() => {
    const el = gl.domElement
    const prevent = (e: TouchEvent) => e.preventDefault()
    el.addEventListener('touchstart', prevent, { passive: false })
    el.addEventListener('touchmove',  prevent, { passive: false })
    return () => {
      el.removeEventListener('touchstart', prevent)
      el.removeEventListener('touchmove',  prevent)
    }
  }, [gl])

  // ── Per-frame update ─────────────────────────────────────────────
  useFrame((_, delta) => {
    // Always apply look rotation so GlideController's lookRef updates show up
    camera.rotation.order = 'YXZ'
    camera.rotation.y = lookRef.current.yaw
    camera.rotation.x = lookRef.current.pitch
    camera.rotation.z = 0

    if (!active) return

    const { w, a, s, d } = keys.current
    if (w || a || s || d) {
      _dir.set(
        (d ? 1 : 0) - (a ? 1 : 0),
        0,
        (s ? 1 : 0) - (w ? 1 : 0),
      )
      if (_dir.lengthSq() > 0) {
        _dir.normalize()
        _euler.set(0, lookRef.current.yaw, 0)
        _dir.applyEuler(_euler)
        camera.position.addScaledVector(_dir, SPEED * delta)
      }
    }

    // Lock eye height and clamp to room
    camera.position.y = EYE_HEIGHT
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, bounds.minX, bounds.maxX)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, bounds.minZ, bounds.maxZ)
  })

  return null
}
