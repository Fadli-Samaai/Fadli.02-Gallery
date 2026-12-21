# Fadli.02 Gallery — Codebase Context

## Project Overview

A personal photo gallery web app for photographer **Fadli.02**. It displays a masonry photo grid and a 3D showroom, and supports image uploads via a form. The upload feature is toggle-controlled via a database flag.

**Live stack:** React 19 + TypeScript + Vite + Tailwind CSS 4 + Supabase (PostgreSQL + Edge Functions) + Google Cloud Storage + Docker/Nginx

---

## Directory Structure

```
my-gallery/
├── src/
│   ├── components/
│   │   ├── Gallery.tsx          # Masonry photo grid with lightbox
│   │   ├── Lightbox.tsx         # Lightbox modal (prev/next, swipe, download)
│   │   ├── Navbar.tsx           # Nav with branding + upload button
│   │   ├── UploadPage.tsx       # Upload form
│   │   └── showroom/
│   │       ├── Showroom.tsx     # 3D gallery scene entry point
│   │       ├── Hall.tsx         # 3D hall/room layout
│   │       ├── Artwork.tsx      # Individual artwork frame in 3D
│   │       ├── Player.tsx       # First-person camera controller
│   │       ├── layout.ts        # Room/frame layout calculations
│   │       └── quality.ts       # Render quality settings
│   ├── lib/
│   │   └── usePhotos.ts         # Supabase fetch hook with localStorage cache
│   ├── config.ts                # HOME_VIEW, PHOTOS_PER_ROOM, TEXTURE_WIDTH
│   ├── App.tsx                  # Router setup (/, /grid, /showroom, /upload)
│   ├── main.tsx                 # React entry point
│   └── index.css                # Global styles (Tailwind import)
├── supabase/
│   ├── config.toml              # Supabase project config
│   └── functions/
│       └── generate-upload-url/ # Deno edge function for GCS signed URLs
│           └── index.ts
├── public/
│   └── FS_logo.svg              # Brand logo
├── Dockerfile                   # Multi-stage build (Node → Nginx)
├── nginx.conf                   # SPA fallback config
└── vite.config.ts
```

---

## Components

### `Gallery.tsx`
- Fetches all photos from Supabase `photos` table via `usePhotos` hook
- Shuffles using Fisher-Yates on load
- Masonry layout: 1 col mobile → 2 col tablet → 4 col desktop
- Odd columns are staggered ~12–24px for Pinterest-style offset
- Images served via **wsrv.nl** CDN (auto WebP, responsive width, 80% quality)
  - Mobile (1 col): `w=450`, tablet (2 col): `w=500`, desktop (4 col): `w=400`
- First 4 images load eagerly, rest lazy-load
- **Infinite scroll**: renders 20 photos initially, `IntersectionObserver` sentinel loads +20 as user scrolls (400px lookahead)
- Lightbox modal on click (see `Lightbox.tsx`)
- Title display strips parentheses/brackets via regex

### `Lightbox.tsx`
- Prev/next navigation (arrows + keyboard)
- Touch swipe on mobile
- Download original (direct GCS link)
- Escape / Enter / browser back button to close
- Fade-in animation on open

### `showroom/`
- 3D first-person gallery experience (React Three Fiber)
- Photos displayed as framed artwork on walls
- `PHOTOS_PER_ROOM` and `TEXTURE_WIDTH` tunable in `config.ts`
- Textures fetched via wsrv.nl at `TEXTURE_WIDTH` px (default 1024)

### `UploadPage.tsx`
- Drag-and-drop file input (image/* only)
- Fields: file, title, alt text
- Auto-detects image dimensions via `Image` API
- Safe filename generation (lowercase, alphanumeric, underscores)
- Checks for duplicate filenames in `photos` table, optionally randomizes
- Upload flow:
  1. Call `generate-upload-url` edge function → get signed GCS URL
  2. PUT file directly to GCS
  3. Insert record into `photos` table with metadata

### `Navbar.tsx`
- Sticky nav with blur effect
- Instagram link: `https://instagram.com/fadli.02`
- Upload button visibility controlled by `site_config.is_upload_active` DB flag
- Scroll-aware styling

---

## `usePhotos.ts`

- Fetches only needed columns: `id, image_url, title, alt_text, width, height`
- **localStorage cache** (`photos_cache` key): initializes from cache for instant repeat visits, always refreshes from DB in the background and updates the cache
- `loading` starts as `false` when cached data exists (no spinner on repeat visits)

---

## `config.ts`

```ts
HOME_VIEW: 'showroom' | 'grid'  // which view "/" serves (rebuild required to change)
PHOTOS_PER_ROOM: number          // photos per room in the 3D showroom
TEXTURE_WIDTH: number            // wsrv.nl texture width for 3D scene (default 1024)
```

---

## Database Schema (Supabase / PostgreSQL)

### `photos`
| Column | Type | Notes |
|---|---|---|
| id | uuid | primary key |
| created_at | timestamp | auto |
| image_url | text | GCS public URL |
| title | text | nullable |
| alt_text | text | nullable |
| width | integer | nullable |
| height | integer | nullable |
| file_name_google_cloud | text | filename in GCS bucket |

### `site_config`
| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| is_upload_active | boolean | toggles upload button in Navbar |

---

## Edge Function: `generate-upload-url`

- **Runtime:** Deno (Supabase Edge Functions)
- **JWT:** Required (`verify_jwt = true`)
- **What it does:** Receives `filename` + `contentType`, returns a 15-minute GCS signed URL for a direct PUT upload
- **GCS Bucket:** `fadli-samaai-gallery`
- **Public URL pattern:** `https://storage.googleapis.com/fadli-samaai-gallery/{filename}`

---

## Environment Variables

### Frontend (`.env`, baked at Vite build time)
```
VITE_SUPABASE_URL=https://[project-id].supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGc...
```

### Edge Function (Supabase secrets)
```
GCP_PROJECT_ID=...
GCP_SERVICE_ACCOUNT_KEY=...  (JSON credentials string)
GCP_BUCKET_NAME=fadli-samaai-gallery
```

---

## Key Dependencies

| Package | Version | Purpose |
|---|---|---|
| react | 19.2.0 | UI framework |
| react-router-dom | 7.13.1 | Client-side routing |
| @react-three/fiber | latest | 3D rendering (showroom) |
| @react-three/drei | latest | 3D helpers |
| @supabase/supabase-js | 2.98.0 | Supabase client |
| tailwindcss | 4.2.1 | Utility CSS |
| lucide-react | 0.577.0 | Icons |
| vite | 7.3.1 | Build tool |

---

## Deployment

**Docker (production):**
```bash
docker build \
  --build-arg VITE_SUPABASE_URL=<url> \
  --build-arg VITE_SUPABASE_ANON_KEY=<key> \
  -t fadli-gallery .
```
- Multi-stage: Node build → Nginx Alpine serving `/dist`
- Nginx handles SPA routing (all paths → `index.html`)

**Dev:**
```bash
npm run dev      # Vite HMR dev server
npm run build    # Production build
```

---

## Data Flow Summary

**Gallery:**
```
Page load → usePhotos (localStorage cache → instant) → Supabase refresh in BG
         → Shuffle → Render first 20 → IntersectionObserver loads +20 on scroll
Image click → Lightbox modal (wsrv.nl optimized preview + GCS download link)
```

**Showroom:**
```
Page load → usePhotos → split into rooms (PHOTOS_PER_ROOM)
         → React Three Fiber scene → framed artworks on walls
         → Textures via wsrv.nl at TEXTURE_WIDTH px
```

**Upload:**
```
Form submit → Edge function (generate-upload-url)
           → Signed GCS URL returned
           → PUT file to GCS directly
           → Insert row into photos table
```

---

## Recent Git History

| Commit | Summary |
|---|---|
| latest | Gallery perf: localStorage cache, specific column select, responsive wsrv widths, infinite scroll |
| `1f58775` | Added image dimensions, optimized uploads, migrated to Google Cloud Storage |
| `45879cb` | Fixed lightbox on mobile, added loading spinner for first row |
| `cf5f905` | Changed title |
| `50a2ddf` | Initial gallery complete, Dockerized |

---

## Known Limitations / Not Yet Built

- No admin panel — upload toggled manually in DB
- No image search or filtering
- No image deletion or management UI
- No user authentication (gallery is public)
