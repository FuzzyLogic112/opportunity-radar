import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath, URL } from 'node:url'

// mode:
//   development  -> .env.development (http backend via dev proxy)
//   mock         -> .env.mock        (in-browser mock services)
//   preview      -> .env.preview     (mock services, bundled into ONE html file for sharing)
//   production   -> .env.production  (http backend)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.DEV_PROXY_TARGET // server-side only, never exposed to the bundle
  return {
    plugins: [react(), ...(mode === 'preview' ? [viteSingleFile()] : [])],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    base: mode === 'preview' ? './' : env.VITE_PUBLIC_BASE || '/',
    server: {
      port: 5173,
      proxy: proxyTarget
        ? {
            '/api/v3': { target: proxyTarget, changeOrigin: true },
            '/desk': { target: proxyTarget, changeOrigin: true },
            '/ws': { target: proxyTarget.replace(/^http/, 'ws'), ws: true },
          }
        : undefined,
    },
    build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist', sourcemap: false },
  }
})

