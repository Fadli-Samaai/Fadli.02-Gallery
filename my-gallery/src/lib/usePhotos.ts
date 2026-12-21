import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

export interface Photo {
  id: string
  image_url: string
  title: string | null
  alt_text: string | null
  width: number | null
  height: number | null
}

const CACHE_KEY = 'photos_cache'

function readCache(): Photo[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeCache(photos: Photo[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(photos))
  } catch {}
}

// Returns photos ordered newest-first (for the showroom, where order is stable).
// The grid shuffles on its own after receiving the list.
// On repeat visits, cached photos are shown instantly while the DB refreshes in the background.
export function usePhotos() {
  const [photos, setPhotos] = useState<Photo[]>(() => readCache())
  const [loading, setLoading] = useState(() => readCache().length === 0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('photos')
      .select('id,image_url,title,alt_text,width,height')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          console.error('Error fetching photos:', error)
          setError(error.message)
        } else if (data) {
          setPhotos(data)
          writeCache(data)
        }
        setLoading(false)
      })
  }, [])

  return { photos, loading, error }
}
