import { defineConfig } from 'vite';

// base './' : GitHub Pages gibi alt klasörde de çalışsın
export default defineConfig({ base: './', server: { port: 5175, strictPort: true }, build: { target: 'esnext', chunkSizeWarningLimit: 3000 } });
