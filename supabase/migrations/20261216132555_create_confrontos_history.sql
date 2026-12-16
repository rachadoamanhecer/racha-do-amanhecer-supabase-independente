create table if not exists public.confrontos (
  id uuid primary key default gen_random_uuid(),
  data_partida date not null,
  gols_amarelo integer not null default 0 check (gols_amarelo >= 0),
  gols_cinza integer not null default 0 check (gols_cinza >= 0),
  resultado text generated always as (
    case
      when gols_amarelo > gols_cinza then 'VITORIA_AMARELO'
      when gols_cinza > gols_amarelo then 'VITORIA_CINZA'
      else 'EMPATE'
    end
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists confrontos_data_partida_idx
  on public.confrontos (data_partida desc);

create or replace function public.atualizar_confrontos_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists confrontos_updated_at on public.confrontos;
create trigger confrontos_updated_at
before update on public.confrontos
for each row execute function public.atualizar_confrontos_updated_at();

alter table public.confrontos enable row level security;

grant select on table public.confrontos to anon, authenticated;
grant insert, update, delete on table public.confrontos to authenticated;

drop policy if exists "Leitura publica confrontos" on public.confrontos;
create policy "Leitura publica confrontos"
on public.confrontos for select
to anon, authenticated
using (true);

drop policy if exists "Admin insere confrontos" on public.confrontos;
create policy "Admin insere confrontos"
on public.confrontos for insert
to authenticated
with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

drop policy if exists "Admin atualiza confrontos" on public.confrontos;
create policy "Admin atualiza confrontos"
on public.confrontos for update
to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

drop policy if exists "Admin exclui confrontos" on public.confrontos;
create policy "Admin exclui confrontos"
on public.confrontos for delete
to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

revoke all on function public.atualizar_confrontos_updated_at() from public;
