import { defineConfig } from "vite";
export default defineConfig({
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "build",
    lib: { entry: "src/dashboard.jsx", name: "TrinetraDashboard", formats: ["iife"], fileName: () => "dashboard-react.js" },
    emptyOutDir: true
  }
});
