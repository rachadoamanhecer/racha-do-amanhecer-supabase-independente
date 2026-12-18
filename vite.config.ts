// Keep Lovable's managed preview configuration intact. Cloudflare Builds set
// CLOUDFLARE_WORKERS_BUILD=1 so the same Vite entrypoint selects the Workers adapter.
import { defineConfig as defineLovableConfig } from "@lovable.dev/vite-tanstack-config";
import cloudflareConfig from "./vite.cloudflare.config";

const lovableConfig = defineLovableConfig({
  tanstackStart: {
    // Keep the custom SSR error wrapper used by src/server.ts.
    server: { entry: "server" },
  },
});

export default process.env.CLOUDFLARE_WORKERS_BUILD === "1"
  ? cloudflareConfig
  : lovableConfig;
