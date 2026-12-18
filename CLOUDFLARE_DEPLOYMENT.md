# Publicação na Cloudflare Workers

Este repositório mantém duas configurações separadas:

- `vite.config.ts`: configuração atual do Lovable, preservada para continuar usando o editor.
- `vite.cloudflare.config.ts`: build independente para Cloudflare Workers.

## Comandos

- `bun run build:cloudflare`: gera o build para Cloudflare.
- `bun run preview:cloudflare`: executa uma prévia local do build.
- `bun run deploy:cloudflare`: compila e publica com Wrangler.
- `bun run cf-typegen`: gera os tipos das configurações Cloudflare.

## Workers Builds

Ao conectar este repositório em Workers & Pages > Create application > GitHub, use:

- Worker name: `racha-do-amanhecer`
- Production branch: `main`
- Build command: `bun run build:cloudflare`
- Deploy command: `bunx wrangler deploy`
- Root directory: `/`

O build requer que o aplicativo tenha as variáveis públicas de build presentes no arquivo de ambiente já usado pelo projeto: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` e as variáveis `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_*` quando o recurso de mapas estiver habilitado. Não coloque chaves de serviço Supabase ou outras credenciais privadas em variáveis `VITE_*`.

A conexão GitHub e as variáveis de build/runtime devem ser configuradas no painel da Cloudflare. O deploy não substitui nem migra o banco Supabase.
