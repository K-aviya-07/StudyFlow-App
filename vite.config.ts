import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({ plugins: [react(), VitePWA({ registerType: "autoUpdate", includeAssets: ["favicon.svg"], manifest: { name: "StudyFlow", short_name: "StudyFlow", description: "Your personal study planner", theme_color: "#172554", background_color: "#f6f7fb", display: "standalone", start_url: "/", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }] } })] });