import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The app is the site's root. A GitHub Pages project site lives under
// /<repo>/, so the deploy workflow passes that in as VITE_BASE; in dev and
// in a local preview of the build the root is "/".
const base = process.env.VITE_BASE ?? "/";

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    // Force a single React instance — Vite dev otherwise pre-bundles some
    // Radix packages (e.g. react-toast) against a duplicate React, which
    // throws "Invalid hook call" in the dev server. No-op for the prod build.
    dedupe: ["react", "react-dom"],
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "../shared"),
    },
  },
  server: { port: 5173, open: true },
});
