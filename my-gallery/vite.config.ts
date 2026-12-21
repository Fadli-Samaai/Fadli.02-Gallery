import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],

  build: {
    // Warn if any single chunk exceeds 1 MB (three.js is large but expected)
    chunkSizeWarningLimit: 1200,

    rollupOptions: {
      output: {
        // Split large vendor libs into separate cacheable chunks.
        // Browsers re-use cached chunks across deploys when only app code changes.
        manualChunks: {
          // three.js alone is ~600 KB min+gz; keep it isolated.
          'vendor-three':    ['three'],
          // R3F + drei share internal imports — bundle together.
          'vendor-r3f':      ['@react-three/fiber', '@react-three/drei'],
          // React core rarely changes between deploys.
          'vendor-react':    ['react', 'react-dom', 'react-router-dom'],
          // Supabase client.
          'vendor-supabase': ['@supabase/supabase-js'],
        },
      },
    },
  },
})
