import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { prerender } from './scripts/prerender.ts';
export default defineConfig({ plugins: [react(), prerender()], worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 700 } });
