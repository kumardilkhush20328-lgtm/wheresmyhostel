import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Root base '/' guarantees clean asset resolution across clean URLs (/explore, /explore/, /for-owners/)
// on custom domains (wheresmyhostel.com), Cloudflare Pages (.pages.dev), and localhost.
export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('src/data/indiaLocations')) {
            return 'india-locations';
          }
          return undefined;
        },
      },
    },
  },
});
