import { useMemo, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { usePhotos, type Photo } from '../lib/usePhotos'
import Lightbox, { cleanTitle } from './Lightbox'
import { useEffect } from 'react'

function useColumns() {
  const [numCols, setNumCols] = useState(() => {
    if (window.innerWidth < 640) return 1
    if (window.innerWidth < 1024) return 2
    return 4
  })

  useEffect(() => {
    const update = () => {
      if (window.innerWidth < 640) setNumCols(1)
      else if (window.innerWidth < 1024) setNumCols(2)
      else setNumCols(4)
    }
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return numCols
}

const PAGE_SIZE = 20

function ImageCard({
  photo,
  onClick,
  priority,
  onLoad,
  imgWidth,
}: {
  photo: Photo
  onClick: () => void
  priority?: boolean
  onLoad?: () => void
  imgWidth: number
}) {
  const aspectRatioStyle =
    photo.width && photo.height ? { aspectRatio: `${photo.width} / ${photo.height}` } : {}

  const src = `https://wsrv.nl/?url=${encodeURIComponent(photo.image_url)}&w=${imgWidth}&output=webp&q=80`

  return (
    <div
      onClick={onClick}
      className="group relative bg-white p-2 sm:p-3 shadow-sm cursor-zoom-in transition-all duration-500 hover:scale-[1.02] hover:shadow-md rounded-2xl overflow-hidden"
      style={aspectRatioStyle}
    >
      <img
        src={src}
        alt={photo.alt_text || 'Gallery image'}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={onLoad}
        onError={onLoad}
        className="w-full h-full object-cover rounded-xl"
      />

      <div className="absolute inset-2 sm:inset-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none rounded-xl">
        <span className="text-white font-medium tracking-widest uppercase text-xs">
          {cleanTitle(photo.title) || 'VIEW'}
        </span>
      </div>
    </div>
  )
}

export default function Gallery() {
  const { photos: rawPhotos, loading: loadingDB } = usePhotos()
  const [loadedInitialCount, setLoadedInitialCount] = useState(0)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const numCols = useColumns()
  const imgWidth = numCols === 1 ? 450 : numCols === 2 ? 500 : 400

  // Shuffle once when photos arrive
  const photos = useMemo(() => {
    const shuffled = [...rawPhotos]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
  }, [rawPhotos])

  const targetInitialCount = Math.min(4, photos.length)
  const isReady = photos.length > 0 && loadedInitialCount >= targetInitialCount
  const showLoader = loadingDB || (!isReady && photos.length > 0)
  const photosToRender = isReady ? photos.slice(0, visibleCount) : photos.slice(0, 4)

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisibleCount(c => c + PAGE_SIZE) },
      { rootMargin: '400px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [isReady])

  const columns: Photo[][] = Array.from({ length: numCols }, () => [])
  photosToRender.forEach((photo, i) => columns[i % numCols].push(photo))

  return (
    <div className="w-full px-4 sm:px-8 pb-20 bg-gray-50 min-h-screen">
      {showLoader && (
        <div className="fixed inset-0 flex justify-center items-center bg-gray-50 z-50">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      )}

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 transition-opacity duration-700 ${
          showLoader ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {columns.map((colPhotos, colIndex) => (
          <div
            key={colIndex}
            className={`flex flex-col gap-6 sm:gap-8 ${
              colIndex === 1 || colIndex === 3 ? 'sm:pt-12 lg:pt-24' : 'pt-4'
            }`}
          >
            {colPhotos.map((photo) => {
              const globalIndex = photos.findIndex((p) => p.id === photo.id)
              const isPriority = globalIndex < 4

              return (
                <ImageCard
                  key={photo.id}
                  photo={photo}
                  priority={isPriority}
                  imgWidth={imgWidth}
                  onLoad={() => {
                    if (isPriority) setLoadedInitialCount((prev) => prev + 1)
                  }}
                  onClick={() => setSelectedIndex(globalIndex)}
                />
              )
            })}
          </div>
        ))}
      </div>

      {isReady && visibleCount < photos.length && (
        <div ref={sentinelRef} className="h-1" />
      )}

      {selectedIndex !== null && (
        <Lightbox
          photos={photos}
          index={selectedIndex}
          onClose={() => setSelectedIndex(null)}
          onNavigate={setSelectedIndex}
        />
      )}
    </div>
  )
}
