import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(() => ({
  plugins: [react()],
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-router-dom",
      "framer-motion",
      "lucide-react",
      "sonner",
      "embla-carousel-react",
      "embla-carousel-autoplay",
      "@radix-ui/react-dialog",
      "@radix-ui/react-tabs",
      "clsx",
      "tailwind-merge",
      "class-variance-authority",
    ],
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        configure(proxy) {
          proxy.on("error", (_err, _req, res) => {
            if (res && !res.headersSent && "writeHead" in res && typeof res.writeHead === "function") {
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ offline: true }));
            }
          });
        },
      },
      "/uploads": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/src/data/products")) {
            return "catalog-data";
          }
          if (id.includes("node_modules")) {
            if (
              id.includes("/react/") ||
              id.includes("/react-dom/") ||
              id.includes("/react-router")
            ) {
              return "react-vendor";
            }
            if (id.includes("/framer-motion/") || id.includes("/motion-dom/")) {
              return "motion-vendor";
            }
            if (
              id.includes("/@radix-ui/") ||
              id.includes("/lucide-react/") ||
              id.includes("/sonner/") ||
              id.includes("/embla-carousel")
            ) {
              return "ui-vendor";
            }
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": decodeURIComponent(new URL("./src", import.meta.url).pathname),
    },
  },
}));
