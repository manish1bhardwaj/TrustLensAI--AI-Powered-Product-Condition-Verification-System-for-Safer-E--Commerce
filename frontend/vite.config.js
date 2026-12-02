import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backend = process.env.VITE_DEV_BACKEND || 'http://localhost:8000'

export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        // Same-origin API calls in development; no CORS round trips.
        proxy: {
            '/api': { target: backend, changeOrigin: true },
            '/uploads': { target: backend, changeOrigin: true },
        },
    },
    build: {
        target: 'es2020',
        cssCodeSplit: true,
        rollupOptions: {
            output: {
                // Long-term cacheable vendor chunk; pages are split per route in App.jsx.
                manualChunks: {
                    react: ['react', 'react-dom', 'react-router-dom'],
                },
            },
        },
    },
})
