import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/lord-of-the-tokens/",
  plugins: [react()],
});
