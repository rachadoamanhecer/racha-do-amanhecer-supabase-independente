import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  accountId: "abeb1c0b064a395a929957091b7549a7",
  worker: {
    name: "racha-do-amanhecer",
    entrypoint: "./src/server.ts",
    compatibilityDate: "2026-12-18",
    env: {
      SUPABASE_URL: bindings.text("https://suydunqzdmtagnsovyyy.supabase.co"),
      SUPABASE_PUBLISHABLE_KEY: bindings.text("sb_publishable_J42F7tFFJgxr58dgsuvXNg_DtZvUGub"),
      // Provisione o valor como secret de runtime; nunca como variável VITE_*.
      SUPABASE_SERVICE_ROLE_KEY: bindings.secret(),
    },
    observability: {
      enabled: true,
    },
  },
});
