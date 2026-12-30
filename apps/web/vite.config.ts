import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(() => {
  const apiTarget = process.env.API_PROXY_TARGET || "http://localhost:5050";
  return {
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
        target: apiTarget,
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
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, "/");
          if (normalizedId.includes("/src/data/products")) {
            return "catalog-data";
          }
          if (normalizedId.includes("node_modules")) {
            if (
              normalizedId.includes("/react/") ||
              normalizedId.includes("/react-dom/") ||
              normalizedId.includes("/react-router")
            ) {
              return "react-vendor";
            }
            if (normalizedId.includes("/framer-motion/") || normalizedId.includes("/motion-dom/")) {
              return "motion-vendor";
            }
            if (
              normalizedId.includes("/@radix-ui/") ||
              normalizedId.includes("/lucide-react/") ||
              normalizedId.includes("/sonner/") ||
              normalizedId.includes("/embla-carousel")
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
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  };
});
