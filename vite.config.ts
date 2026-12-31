import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: false,
  },
  optimizeDeps: {
    exclude: ['stockfish'],
  },
  build: {
    target: 'es2022',
    cssMinify: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-dom') || id.includes('react/')) return 'react-vendor';
            if (id.includes('chess.js')) return 'chess-vendor';
            if (id.includes('lucide-react')) return 'icons-vendor';
          }
          if (id.includes('/src/data/courses/') || id.includes('\\src\\data\\courses\\')) {
            return 'courses-data';
          }
          if (id.includes('courseLocalization')) {
            return 'i18n-courses';
          }
          return undefined;
        },
      },
    },
  },
});
