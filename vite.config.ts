import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/ai-infra-learning-platform/',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false },
});
