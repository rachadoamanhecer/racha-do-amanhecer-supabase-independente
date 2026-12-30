# Publicação independente na Cloudflare Workers

O repositório usa o build Vite com o adaptador Cloudflare. O projeto Supabase existente é `suydunqzdmtagnsovyyy` (não criar nem restaurar outro banco para publicar).

- `vite.config.ts`: usa a configuração Cloudflare independente.
- `vite.cloudflare.config.ts`: plugins Cloudflare, TanStack Start, React e Tailwind.
- `cloudflare.config.ts`: configura o Worker e os bindings de runtime.

## Ambiente

A URL do projeto é https://suydunqzdmtagnsovyyy.supabase.co. O arquivo `.env` versionado contém apenas os valores públicos do projeto, necessários ao build Vite. Se houver variáveis de build no painel, elas devem apontar para o mesmo projeto. Nunca use chaves privilegiadas em variáveis `VITE_`.

O Worker declara `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` como bindings de texto. O valor de `SUPABASE_SERVICE_ROLE_KEY` deve ser configurado exclusivamente como secret de runtime no painel Cloudflare, usando uma chave privilegiada do projeto correto. Não coloque esse valor em Git, logs, variáveis de build ou chat.

## Validação antes de publicar

Use Node.js 22.18+ para o CLI cf e Bun para dependências.

1. `bun install --frozen-lockfile`
2. `bun run test`
3. `CLOUDFLARE_WORKERS_BUILD=1 npx cf build`
4. `npx cf deploy --prebuilt --dry-run`

A validação não deve publicar, alterar o banco ou regravar dependências. Teste o preview e valide login, confirmação de e-mail, recuperação de senha, permissões, partidas e financeiro antes de mesclar a branch. No Supabase, mantenha Confirm email ativo e configure Site URL e URLs de redirecionamento com o endereço Cloudflare verificado (incluindo /auth e /reset-password).

## Workers Builds

- Worker: `racha-do-amanhecer`
- Branch de produção: `main`
- Build: `CLOUDFLARE_WORKERS_BUILD=1 npx cf build`
- Deploy (após aprovação): `npx cf deploy --prebuilt`
- Preview: `npx cf previews deploy`
- Root: `/`

O deploy não executa migrações ou reset do Supabase.
