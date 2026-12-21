import { useEffect, useRef, useState } from 'react'
import { Download, X, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Photo } from '../lib/usePhotos'

interface LightboxProps {
  photos: Photo[]
  index: number
  onClose: () => void
  onNavigate: (index: number) => void
}

export function cleanTitle(title: string | null): string {
  if (!title) return ''
  return title
    .replace(/\s*\(.*?\)\s*/g, '')
    .replace(/[\[\]]/g, '')
    .trim()
}

export default function Lightbox({ photos, index, onClose, onNavigate }: LightboxProps) {
  const photo = photos[index]
  const touchStartX = useRef(0)
  const touchEndX = useRef(0)
  const [visible, setVisible] = useState(false)

  // Animate in
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true))
  }, [])

  const next = () => onNavigate((index + 1) % photos.length)
  const prev = () => onNavigate((index - 1 + photos.length) % photos.length)

  // Keyboard navigation and escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'Enter') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Browser Back button closes lightbox instead of navigating away
  useEffect(() => {
    history.pushState(null, '')
    const onPop = () => onClose()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX
  }
  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX
  }
  const handleTouchEnd = () => {
    const dist = touchStartX.current - touchEndX.current
    if (Math.abs(dist) > 50) dist > 0 ? next() : prev()
    touchStartX.current = 0
    touchEndX.current = 0
  }

  if (!photo) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cleanTitle(photo.title) || 'Photo'}
      className={`fixed inset-0 z-[100] bg-white/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 transition-opacity duration-300 ${visible ? 'opacity-100' : 'opacity-0'}`}
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Close */}
      <button
        className="absolute top-4 right-4 sm:top-8 sm:right-8 text-black/50 hover:text-black transition-colors bg-transparent border-none outline-none cursor-pointer z-50"
        onClick={onClose}
        aria-label="Close"
      >
        <X className="w-8 h-8" />
      </button>

      {/* Prev */}
      <button
        onClick={(e) => { e.stopPropagation(); prev() }}
        className="hidden sm:block absolute left-4 text-black/20 hover:text-black p-2 bg-transparent border-none outline-none cursor-pointer z-50"
        aria-label="Previous photo"
      >
        <ChevronLeft className="w-12 h-12 stroke-1" />
      </button>

      {/* Next */}
      <button
        onClick={(e) => { e.stopPropagation(); next() }}
        className="hidden sm:block absolute right-4 text-black/20 hover:text-black p-2 bg-transparent border-none outline-none cursor-pointer z-50"
        aria-label="Next photo"
      >
        <ChevronRight className="w-12 h-12 stroke-1" />
      </button>

      {/* Image + meta */}
      <div
        className="relative max-w-6xl max-h-full flex flex-col items-center gap-6 pt-12 sm:pt-0"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={photo.image_url}
          className="max-w-full max-h-[75vh] sm:max-h-[80vh] object-contain shadow-2xl select-none"
          alt={photo.alt_text || cleanTitle(photo.title) || 'Gallery photo'}
          draggable="false"
        />

        <div className="text-center space-y-4">
          <h2 className="text-black tracking-[0.3em] font-light uppercase text-sm">
            {cleanTitle(photo.title) || 'UNTITLED'}
          </h2>
          <a
            href={photo.image_url}
            download
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-black/60 hover:text-black text-[10px] tracking-[0.2em] transition-colors uppercase border border-black/20 px-6 py-2 rounded-full bg-transparent hover:bg-black/5"
          >
            <Download className="w-3 h-3" />
            Download Original
          </a>
        </div>
      </div>
    </div>
  )
}
