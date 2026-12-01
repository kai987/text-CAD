import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { releaseBase, releaseBuildDefinitions } from './scripts/release-build-meta.mjs';

export default defineConfig(({ isPreview }) => ({
  base: releaseBase(),
  plugins: [react()],
  define: isPreview ? {} : releaseBuildDefinitions(),
}));
