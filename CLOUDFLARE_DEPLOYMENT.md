# Publicação na Cloudflare Workers

Este repositório mantém configurações separadas:

- `vite.config.ts`: configuração atual do Lovable, preservada para continuar usando o editor.
- `vite.cloudflare.config.ts`: build independente para Cloudflare Workers.
- `cloudflare.config.ts`: configuração do Worker para o Cloudflare CLI `cf`.

## Comandos

- `CLOUDFLARE_WORKERS_BUILD=1 npx cf build`: gera e valida o Build Output.
- `CLOUDFLARE_WORKERS_BUILD=1 npx cf dev`: executa a aplicação localmente no runtime Workers.
- `CLOUDFLARE_WORKERS_BUILD=1 npx cf deploy`: compila e publica o Worker.
- `npx cf workers types`: gera os tipos do ambiente Cloudflare.

O Cloudflare CLI `cf` deve ser executado com Node.js, não Bun. O Bun continua sendo usado para instalar as dependências do repositório.

## Workers Builds

Depois de conectar o GitHub à Cloudflare e criar o Worker a partir deste repositório, configure:

- Worker name: `racha-do-amanhecer`
- Production branch: `main`
- Build command: `CLOUDFLARE_WORKERS_BUILD=1 npx cf build`
- Deploy command: `npx cf deploy --prebuilt`
- Preview command: `npx cf previews deploy`
- Root directory: `/`

O build usa as variáveis públicas do aplicativo: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` e as variáveis `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_*` quando o recurso de mapas estiver habilitado. Não coloque chaves de serviço Supabase ou outras credenciais privadas em variáveis `VITE_*`.

A conexão GitHub e as variáveis de build/runtime devem ser configuradas no painel da Cloudflare. O deploy não substitui nem migra o banco Supabase.
