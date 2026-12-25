import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(srcDir),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    target: "es2022",
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              test: /node_modules[\\/](?:react|react-dom|react-router|react-router-dom|scheduler|zustand)[\\/]/,
              priority: 40,
            },
            {
              name: "vendor-maplibre",
              test: /node_modules[\\/]maplibre-gl[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-leaflet",
              test: /node_modules[\\/](?:leaflet|react-leaflet)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-motion",
              test: /node_modules[\\/](?:motion|framer-motion|vaul)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-offline",
              test: /node_modules[\\/](?:dexie|qrcode-svg)[\\/]/,
              priority: 30,
            },
          ],
        },
      },
    },
  },
});
