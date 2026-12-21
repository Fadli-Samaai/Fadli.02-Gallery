/**
 * Quality-tier detection + accessibility helpers used across the showroom.
 * Called once at startup — results are stable for the page lifetime.
 */

export interface QualityTier {
  /** Device pixel ratio range for the R3F Canvas */
  dpr: [number, number]
  /** Whether to enable MSAA antialias */
  antialias: boolean
  /** Max texture dimension (px) before client-side canvas downscale */
  maxTexSize: number
  /** Texture streaming radius in metres along Z */
  loadDist: number
}

function isMobile(): boolean {
  return (
    navigator.maxTouchPoints > 1 ||
    /Mobi|Android/i.test(navigator.userAgent) ||
    window.innerWidth < 768
  )
}

export function detectQuality(): QualityTier {
  const mobile = isMobile()
  return {
    dpr:        mobile ? [1, 1.5] : [1, 2],
    antialias:  !mobile,
    maxTexSize: mobile ? 512 : 1024,
    loadDist:   mobile ? 7  : 10,
  }
}

/**
 * True when the OS/browser accessibility setting asks for reduced motion.
 * Used to skip the camera-glide animation and turntable spin.
 */
export const reducedMotion: boolean =
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
