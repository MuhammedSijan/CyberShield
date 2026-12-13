import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-zxcvbn',
              test: /node_modules[\\/]@zxcvbn-ts/,
            },
            {
              name: 'vendor-firebase',
              test: /node_modules[\\/](firebase|@firebase)/,
            },
            {
              name: 'vendor-motion-lucide',
              test: /node_modules[\\/](framer-motion|lucide-react)/,
            },
          ],
        },
      },
    },
  },
});
