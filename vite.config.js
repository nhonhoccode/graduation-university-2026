import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        map: fileURLToPath(new URL('./san-truong.html', import.meta.url)),
        admin: fileURLToPath(new URL('./quan-ly-thiep.html', import.meta.url)),
      },
    },
  },
})
