import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'

export default defineConfig({
  plugins: [vue(), ui({ router: false, colorMode: false })],
  server: {
    fs: {
      allow: ['.', '../wireframe/app/assets/PlusJakartaSans.ttf'],
    },
  },
})
