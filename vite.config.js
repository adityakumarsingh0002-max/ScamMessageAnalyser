import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration file.
// The react() plugin enables JSX syntax and fast hot-reload during development.
export default defineConfig({
  plugins: [react()],
});
