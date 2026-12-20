import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["studyflow-brand.webp"],
      manifest: {
        name: "StudyFlow",
        short_name: "StudyFlow",
        description: "Your personal study planner",
        theme_color: "#172554",
        background_color: "#f6f7fb",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/studyflow-brand.webp",
            sizes: "256x256",
            type: "image/webp",
            purpose: "any",
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "firebase-app": ["firebase/app"],
          "firebase-auth": ["firebase/auth"],
          "firebase-firestore": ["firebase/firestore"],
        },
      },
    },
  },
});
