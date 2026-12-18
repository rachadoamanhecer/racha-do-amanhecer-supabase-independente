import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// Dedicated Cloudflare Vite configuration. The default Vite entrypoint selects
// this only when CLOUDFLARE_WORKERS_BUILD=1; otherwise Lovable remains unchanged.
export default defineConfig({
  plugins: [
    cloudflare(),
    tanstackStart({
      server: { entry: "server" },
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
});
