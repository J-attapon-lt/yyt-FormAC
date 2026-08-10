import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative assets work below a GitHub Pages repository path.
  base: "./",
  plugins: [react()],
});
