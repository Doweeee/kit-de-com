import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Le site est servi sous https://doweeee.github.io/kit-de-com/
export default defineConfig({
  base: '/kit-de-com/',
  plugins: [react()],
})
