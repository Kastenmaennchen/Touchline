import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import backups from './backups.mjs'
export default defineConfig({ base: './', plugins: [react(), backups()] })
