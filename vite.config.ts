import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// Output goes to docs/ (GitHub Pages serves it); set MB_OUT=dist to build somewhere harmless while docs/index.html is still the legacy app. emptyOutDir is off on purpose:
// docs/ also holds icons/, manifest.json, legacy/ and variants/, which are not build output.
export default defineConfig({
  base: "/ma-byam_1.0/",
  plugins: [react(), tailwindcss()],
  publicDir: false,
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  build: { outDir: process.env.MB_OUT || "docs", emptyOutDir: false, assetsDir: "assets", sourcemap: false },
  server: { port: 5173 },
});
