# Migração do Racha do Amanhecer para o Supabase externo `suydunqzdmtagnsovyyy`

Nada foi alterado: este plano vem só de leitura do código e do backend atual deste remix. O projeto original não é tocado em nenhuma etapa.

## O que foi verificado

- Backend deste remix (Lovable Cloud): 7 tabelas com RLS, 2 views (`security_invoker=on`), 8 funções, 6 triggers, enum `app_role`, bucket privado `fotos-jogadores` (limite 2 MB, só `image/jpeg`) com 4 políticas em `storage.objects`.
- O backend deste remix está vazio: 0 linhas em todas as tabelas, 0 contas em `auth.users`, 0 fotos. Os dados reais estão só no projeto original.
- Não há arquivos de migration no repositório (`supabase/migrations` não existe; `drizzle/` está em branco). O esquema existe apenas no banco.
- Não há Edge Functions, rotas `/api`, cron (`pg_cron` não instalado), nem uso de IA. `cron-auth.ts` e `LOVABLE_API_KEY`/`LOVABLE_CRON_SECRET` não são usados pelo app.
- Não usa cookies de sessão: a sessão fica no navegador e segue como Bearer token (`attachSupabaseAuth`); `/_authenticated` tem `ssr: false`.

## O que não foi possível verificar

- O banco alvo `suydunqzdmtagnsovyyy`: não tenho acesso a ele daqui. Não posso afirmar que está completo. A etapa 2 é a conferência, feita antes de qualquer mudança de código.
- Se a conexão External Supabase entrega a chave de serviço ao servidor do app (TanStack Start). A etapa 3 confere isso pelos nomes dos secrets, sem ler valores.

## O Lovable permite vincular um Supabase existente sem manter o Cloud?

Segundo a documentação do Lovable:

- Não há troca direta. Um remix de projeto com Cloud continua no Cloud.
- Caminho A (neste remix): remover o banco do Cloud em More → Database → Manage → Settings → Remove, e depois conectar em Settings → General → External Supabase → Connect. A remoção é permanente; aqui apaga apenas o backend vazio deste remix. Antes, confirme que o projeto original continua mostrando seus dados.
- Caminho B: remix sem backend embutido, só pela API do Lovable (plano Business/Enterprise, owner ou admin do workspace).
- Para conectar, um owner/admin do workspace vincula antes a organização do Supabase.

## Etapas

1. **Congelar a referência.** Gerar, a partir do backend deste remix, um único arquivo SQL com o esquema completo (tabelas, constraints, índices, views, funções, triggers, RLS, grants, bucket e políticas de storage) para servir de comparação e de migration inicial.
2. **Conferir o banco alvo** (somente leitura, no SQL Editor do Supabase ou por mim após a conexão) contra a lista "Checklist do alvo". Tudo que faltar vira migration.
3. **Conectar o Supabase externo** pelo caminho A ou B. Em seguida listar os nomes dos secrets disponíveis ao servidor.
4. **Ajustar o código** (lista "Pontos de mudança").
5. **Aplicar o que faltar no alvo** por migrations em `supabase/migrations/`.
6. **Migrar dados do original**: exportar em More → Database → Manage → Settings → Export data e baixar as fotos; importar no alvo na ordem contas → `user_roles`/`perfis` → `jogadores` → `jogadores_contatos` → `partidas` → `estatisticas_partida` → `pagamentos` → arquivos do bucket (mesmos caminhos de `foto_path`).
7. **Validar no preview**: login Google, cadastro com foto, lançamento de partida, parcelas, páginas públicas, e os testes (`bun run test`).
8. **Virar o tráfego**: pausar lançamentos no original, reimportar o delta, publicar este projeto, mover o domínio. O original fica intacto como retorno.

## Pontos de mudança no código

| Arquivo | Mudança |
| --- | --- |
| `.env` | 6 variáveis (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID` e as `VITE_*`) passam a apontar para o alvo. Preenchidas pela conexão; contêm só valores públicos. |
| `supabase/config.toml` | `project_id` → `suydunqzdmtagnsovyyy`. |
| `src/integrations/supabase/client.ts`, `client.server.ts`, `auth-middleware.ts`, `auth-attacher.ts`, `previewAuthStorage.ts`, `types.ts` | Arquivos gerados: são regenerados pela conexão, não editados à mão. `brokeredPreviewStorage` só age dentro do editor do Lovable; fora dele já usa `localStorage`. Conferir o resultado após conectar. |
| `src/integrations/supabase/types.ts` | Regenerar a partir do alvo e comparar com o atual (qualquer diferença indica esquema divergente). |
| `src/integrations/lovable/index.ts` | Remover (login intermediado pelo Cloud). |
| `src/routes/auth.tsx` | Trocar `lovable.auth.signInWithOAuth` por `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: origin + "/auth" } })`; remover o botão "Continuar com Lovable" e o `LovableMark`. O fluxo vira redirecionamento completo; a tela `/auth` já trata o retorno com sessão. |
| `package.json` | Remover `@lovable.dev/cloud-auth-js`; remover `drizzle-kit`, `drizzle-orm`, `postgres` se nada mais usar. |
| `drizzle.config.ts`, `drizzle/` | Remover (dependem de `LOVABLE_DB_MIGRATION_URL`, exclusivo do Cloud). |
| `src/integrations/supabase/cron-auth.ts` | Sem uso; sai com a regeneração ou é removido. |
| `src/lib/racha.server.ts` | Continua usando `supabaseAdmin` para `totais_jogadores`, `estatisticas_partida` com `jogadores` e URLs assinadas. A reescrita de URL interna→pública em `assinarFotos` vira no-op (as duas URLs ficam iguais); manter ou simplificar. |
| `src/lib/jogador-cadastro.ts`, `financeiro.ts`, `use-auth.ts`, rotas | Sem mudança: usam só o cliente do navegador sob RLS. |
| `src/start.ts`, `src/server.ts`, `vite.config.ts` | Sem mudança (hospedagem continua no Lovable). |
| `AGENTS.md` | Atualizar as regras que citam o Cloud (migrations, bucket). |

## Credenciais e configurações (nunca no chat)

Inseridas pelo usuário, em tela segura:

- **Lovable → Settings → General → External Supabase**: autorizar a organização e escolher o projeto. Isso fornece URL e chave publicável.
- **Lovable → Project Settings → Secrets**, somente se a etapa 3 mostrar que faltam ao servidor: `SUPABASE_SERVICE_ROLE_KEY` (chave secreta do projeto alvo), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
- **Painel do Supabase alvo → Authentication → Providers → Google**: Client ID e Client Secret de um cliente OAuth próprio no Google Cloud (o login Google atual usa credenciais gerenciadas pelo Lovable, que não acompanham a migração).
- **Painel do Supabase alvo → Authentication → URL Configuration**: Site URL e Redirect URLs com o endereço de preview, o publicado e o domínio próprio (com `/auth`).
- **Google Cloud Console**: URI de redirecionamento autorizado `https://suydunqzdmtagnsovyyy.supabase.co/auth/v1/callback`.

Não são necessários: `LOVABLE_API_KEY`, `LOVABLE_CRON_SECRET`, senha do banco no app.

## Checklist do alvo (o que precisa existir antes de virar o tráfego)

- Tabelas com RLS ligado: `jogadores`, `jogadores_contatos`, `partidas`, `estatisticas_partida`, `pagamentos`, `perfis`, `user_roles`.
- Políticas: 5 em `estatisticas_partida`, 4 em `jogadores`, 4 em `jogadores_contatos`, 2 em `pagamentos`, 5 em `partidas`, 1 em `perfis`, 1 em `user_roles`. Leitura anônima só em `partidas` e `estatisticas_partida`.
- Views `totais_jogadores` e `resumo_partidas` com `security_invoker=on`.
- Enum `app_role` (`visitante`, `admin`).
- Funções: `has_role`, `registrar_acesso`, `salvar_partida`, `abrir_periodo_financeiro`, `carimbar_pagamento`, `criar_parcelas_do_jogador`, `proteger_cadastro_jogador`, `proteger_exclusao_jogador`, todas com `search_path = public`.
- EXECUTE das funções: nenhum para `anon`/`public`; `criar_parcelas_do_jogador` e `proteger_exclusao_jogador` sem `authenticated`. Um projeto Supabase padrão concede EXECUTE por padrão, então os `REVOKE` precisam ser explícitos.
- Triggers: `jogadores_criar_parcelas`, `jogadores_proteger_cadastro` (INSERT e UPDATE), `jogadores_proteger_exclusao`, `pagamentos_carimbar` (INSERT e UPDATE).
- Storage: bucket `fotos-jogadores` privado, 2 MB, `image/jpeg`, com as 4 políticas (leitura por admin ou dono, envio, troca, remoção).
- Auth: provedor Google ativo; URLs de redirecionamento cadastradas.
- Extensões: `pgcrypto`, `uuid-ossp`.

## Riscos a tratar antes da virada

- **Administrador.** `registrar_acesso()` dá o papel de admin à primeira conta apenas se não existir nenhum admin. Se as contas forem recriadas no alvo com novos IDs, `user_roles`, `jogadores.user_id`, `pagamentos.atualizado_por` e a pasta de cada foto (`<user_id>/...`) deixam de corresponder. Solução preferida: migrar `auth.users` e `auth.identities` preservando os IDs. Alternativa: remapear IDs por e-mail após o primeiro login.
- **Contas que entraram com "Lovable".** Esse provedor não existe fora do Cloud; essas pessoas precisarão entrar com Google usando o mesmo e-mail e ter o cadastro religado.
- **Parcelas duplicadas.** O trigger `jogadores_criar_parcelas` cria 10 parcelas ao inserir um jogador. Na importação, carregar `jogadores` e depois sobrescrever `pagamentos` com os dados do original (ou desativar o trigger durante a carga).
- **Auditoria de pagamentos.** `pagamentos_carimbar` reescreve `data_pagamento` e `atualizado_por`; desativar durante a carga para preservar as datas originais.
- **URLs de fotos.** As URLs assinadas valem 7 dias e são do backend antigo; após a virada passam a ser geradas pelo alvo, sem ação extra.
