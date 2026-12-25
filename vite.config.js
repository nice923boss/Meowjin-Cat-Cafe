import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5391, strictPort: true }, build: { target: 'es2022', chunkSizeWarningLimit: 9000, assetsInlineLimit: 4096 } });
