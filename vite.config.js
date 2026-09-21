import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const normalizeModuleId = (id) => id.replace(/\\/g, "/")

function manualChunks(id) {
  const moduleId = normalizeModuleId(id)
  if (!moduleId.includes("/node_modules/")) return undefined

  if (/\/node_modules\/(react|react-dom|scheduler)\//.test(moduleId)) {
    return "vendor-react"
  }

  if (/\/node_modules\/(react-router|react-router-dom)\//.test(moduleId)) {
    return "vendor-router"
  }

  if (/\/node_modules\/(lottie-react|lottie-web)\//.test(moduleId)) {
    return "vendor-lottie"
  }

  if (/\/node_modules\/(lucide-react|react-icons)\//.test(moduleId)) {
    return "vendor-icons"
  }

  if (
    /\/node_modules\/(?:@radix-ui\/|sonner\/|class-variance-authority\/|clsx\/|tailwind-merge\/)/.test(
      moduleId
    )
  ) {
    return "vendor-ui"
  }

  if (/\/node_modules\/axios\//.test(moduleId)) {
    return "vendor-http"
  }

  return undefined
}

export default defineConfig({
  root: path.resolve(__dirname, "./frontend"),
  envDir: __dirname,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./frontend/src"),
    },
  },
  build: {
    outDir: path.resolve(__dirname, "./dist"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
})
