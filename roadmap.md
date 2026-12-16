# Roadmap: migracao para o Supabase externo

Plano aprovado: `.lovable/plan/` (16/12/2026). O projeto original nao e alterado em nenhuma etapa.

- [x] 1. Esquema de referencia gerado a partir do backend deste remix (arquivos em Files: `racha-esquema-referencia.sql`, `racha-conferir-alvo.sql`).
- [ ] 2. Conferir o banco alvo. Aguarda: o dono rodar `racha-conferir-alvo.sql` no projeto alvo, ou a conexao da etapa 3.
- [ ] 3. Conectar o Supabase externo. Aguarda o dono: remover o banco do Cloud deste remix (ou remix sem backend pela API) e conectar em Settings > General > External Supabase.
- [ ] 4. Ajustar o codigo (login Google direto, remover integracao Lovable e drizzle, regenerar tipos). Aguarda a etapa 3: antes dela quebraria o login deste remix.
- [ ] 5. Aplicar no alvo o que faltar, por migrations.
- [ ] 6. Migrar dados, contas e fotos do projeto original.
- [ ] 7. Validar no preview e rodar os testes.
- [ ] 8. Virar o trafego (publicar e mover o dominio).
