import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Using relative base './' ensures smooth deployment across localhost,
// GitHub Pages subpaths (username.github.io/wheresmyhostel/), and custom domains (wheresmyhostel.com).
export default defineConfig({
  base: './',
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
