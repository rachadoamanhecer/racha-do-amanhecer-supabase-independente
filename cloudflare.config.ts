import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "abeb1c0b064a395a929957091b7549a7",
  worker: {
    name: "racha-do-amanhecer",
    entrypoint: "./src/server.ts",
    compatibilityDate: "2026-12-18",
    observability: {
      enabled: true,
    },
  },
});
