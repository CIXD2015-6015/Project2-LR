import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: "/Project2-LR/",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "pages-html-placeholder-cleanup",
      transformIndexHtml(html) {
        return html
          .replace('lang="<!-- figma:lang -->"', 'lang="en"')
          .replace(/<!-- figma:(?:head-start|head-end|body-start|body-end) -->/g, "");
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "src"),
    },
  },
});
