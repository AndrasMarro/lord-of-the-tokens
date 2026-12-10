import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/lord-of-the-tokens/",
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely: separate files stay cached across deploys and download in parallel.
        manualChunks: {
          react: ["react", "react-dom", "react-dom/client"],
          supabase: ["@supabase/supabase-js"],
        },
      },
    },
  },
});
