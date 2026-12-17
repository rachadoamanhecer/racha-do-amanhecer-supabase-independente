alter table public.partidas
  add column if not exists gols_amarelo integer not null default 0 check (gols_amarelo >= 0),
  add column if not exists gols_cinza integer not null default 0 check (gols_cinza >= 0);

alter table public.confrontos
  add column if not exists partida_id uuid references public.partidas(id) on delete set null;

-- Migra cada confronto antigo para uma partida com a mesma data e placar.
-- O registro original em confrontos permanece intacto e fica vinculado à nova partida.
insert into public.partidas (data_partida, descricao, gols_amarelo, gols_cinza)
select c.data_partida, 'Confronto histórico migrado', c.gols_amarelo, c.gols_cinza
from public.confrontos c
where c.partida_id is null;

with confrontos_ordenados as (
  select c.id, c.data_partida, c.gols_amarelo, c.gols_cinza,
         row_number() over (
           partition by c.data_partida, c.gols_amarelo, c.gols_cinza order by c.id
         ) as rn
  from public.confrontos c where c.partida_id is null
), partidas_ordenadas as (
  select p.id, p.data_partida, p.gols_amarelo, p.gols_cinza,
         row_number() over (
           partition by p.data_partida, p.gols_amarelo, p.gols_cinza order by p.created_at, p.id
         ) as rn
  from public.partidas p where p.descricao = 'Confronto histórico migrado'
)
update public.confrontos c
set partida_id = p.id
from confrontos_ordenados co
join partidas_ordenadas p
  on p.data_partida = co.data_partida
 and p.gols_amarelo = co.gols_amarelo
 and p.gols_cinza = co.gols_cinza
 and p.rn = co.rn
where c.id = co.id;

create table if not exists public.partida_eventos (
  id uuid primary key default gen_random_uuid(),
  partida_id uuid not null references public.partidas(id) on delete cascade,
  tipo text not null check (tipo in ('gol', 'ausencia', 'cartao')),
  jogador_id uuid not null references public.jogadores(id) on delete restrict,
  assistente_id uuid references public.jogadores(id) on delete restrict,
  tipo_cartao text check (tipo_cartao in ('amarelo', 'vermelho')),
  created_at timestamptz not null default now(),
  constraint partida_eventos_validacao check (
    (tipo = 'gol' and (assistente_id is null or assistente_id <> jogador_id) and tipo_cartao is null)
    or (tipo = 'ausencia' and assistente_id is null and tipo_cartao is null)
    or (tipo = 'cartao' and assistente_id is null and tipo_cartao is not null)
  )
);

create index if not exists partida_eventos_partida_idx on public.partida_eventos(partida_id);
create index if not exists partida_eventos_jogador_tipo_idx on public.partida_eventos(jogador_id, tipo);

alter table public.partida_eventos enable row level security;
grant select on public.partida_eventos to anon, authenticated;
grant insert, update, delete on public.partida_eventos to authenticated;

drop policy if exists "Leitura publica eventos partida" on public.partida_eventos;
create policy "Leitura publica eventos partida" on public.partida_eventos
for select to anon, authenticated using (true);

drop policy if exists "Admin gerencia eventos partida" on public.partida_eventos;
create policy "Admin gerencia eventos partida" on public.partida_eventos
for all to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

create or replace view public.ranking_eventos_jogadores as
select
  j.id as jogador_id,
  j.nome,
  count(e.id) filter (where e.tipo = 'gol')::integer as gols_eventos,
  count(e.id) filter (where e.tipo = 'gol' and e.assistente_id is not null)::integer as assistencias_eventos,
  count(e.id) filter (where e.tipo = 'ausencia')::integer as ausencias,
  count(e.id) filter (where e.tipo = 'cartao')::integer as cartoes,
  count(e.id) filter (where e.tipo = 'cartao' and e.tipo_cartao = 'amarelo')::integer as cartoes_amarelos,
  count(e.id) filter (where e.tipo = 'cartao' and e.tipo_cartao = 'vermelho')::integer as cartoes_vermelhos
from public.jogadores j
left join public.partida_eventos e on e.jogador_id = j.id
group by j.id, j.nome;

grant select on public.ranking_eventos_jogadores to anon, authenticated;

create or replace function public.salvar_partida_completa(
  _partida_id uuid,
  _data_partida date,
  _descricao text,
  _estatisticas jsonb,
  _gols_amarelo integer,
  _gols_cinza integer,
  _eventos jsonb
) returns uuid
language plpgsql
security invoker
set search_path = public
as $function$
declare
  _id uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Apenas o administrador pode registrar partidas';
  end if;
  if _data_partida is null then raise exception 'Informe a data da partida'; end if;
  if _gols_amarelo is null or _gols_cinza is null or _gols_amarelo < 0 or _gols_cinza < 0 then
    raise exception 'Informe um placar válido';
  end if;

  if _partida_id is null then
    insert into public.partidas(data_partida, descricao, gols_amarelo, gols_cinza)
    values (_data_partida, nullif(btrim(coalesce(_descricao,'')),''), _gols_amarelo, _gols_cinza)
    returning id into _id;
  else
    update public.partidas
    set data_partida = _data_partida,
        descricao = nullif(btrim(coalesce(_descricao,'')),''),
        gols_amarelo = _gols_amarelo,
        gols_cinza = _gols_cinza
    where id = _partida_id
    returning id into _id;
    if _id is null then raise exception 'Partida não encontrada'; end if;
    delete from public.estatisticas_partida where partida_id = _id;
    delete from public.partida_eventos where partida_id = _id;
  end if;

  insert into public.estatisticas_partida
    (partida_id, jogador_id, gols, assistencias, faltas, km_percorridos, gols_sofridos, defesas_dificeis)
  select _id, j.id, coalesce(x.gols,0), coalesce(x.assistencias,0), coalesce(x.faltas,0),
         coalesce(x.km_percorridos,0),
         case when j.posicao = 'Goleiro' then coalesce(x.gols_sofridos,0) else 0 end,
         case when j.posicao = 'Goleiro' then coalesce(x.defesas_dificeis,0) else 0 end
  from jsonb_to_recordset(coalesce(_estatisticas,'[]'::jsonb)) as x(
    jogador_id uuid, gols integer, assistencias integer, faltas integer,
    km_percorridos numeric, gols_sofridos integer, defesas_dificeis integer
  )
  join public.jogadores j on j.id = x.jogador_id;

  insert into public.partida_eventos(partida_id,tipo,jogador_id,assistente_id,tipo_cartao)
  select _id, x.tipo, x.jogador_id, x.assistente_id, x.tipo_cartao
  from jsonb_to_recordset(coalesce(_eventos,'[]'::jsonb)) as x(
    tipo text, jogador_id uuid, assistente_id uuid, tipo_cartao text
  )
  join public.jogadores j on j.id = x.jogador_id
  where x.tipo in ('gol','ausencia','cartao')
    and (x.assistente_id is null or exists(select 1 from public.jogadores a where a.id=x.assistente_id));

  -- Gols e assistências passam a refletir os eventos individualizados.
  insert into public.estatisticas_partida(partida_id,jogador_id,gols,assistencias)
  select _id, e.jogador_id, count(*) filter(where e.tipo='gol')::integer, 0
  from public.partida_eventos e
  where e.partida_id=_id and e.tipo='gol'
  group by e.jogador_id
  on conflict (partida_id,jogador_id) do update set gols=excluded.gols;

  insert into public.estatisticas_partida(partida_id,jogador_id,gols,assistencias)
  select _id, e.assistente_id, 0, count(*)::integer
  from public.partida_eventos e
  where e.partida_id=_id and e.tipo='gol' and e.assistente_id is not null
  group by e.assistente_id
  on conflict (partida_id,jogador_id) do update set assistencias=excluded.assistencias;

  return _id;
end;
$function$;

grant execute on function public.salvar_partida_completa(uuid,date,text,jsonb,integer,integer,jsonb) to authenticated;
