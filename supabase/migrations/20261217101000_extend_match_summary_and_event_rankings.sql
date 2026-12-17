create or replace view public.resumo_partidas as
select p.id, p.data_partida, p.descricao, p.created_at,
       count(e.id)::integer as jogadores,
       coalesce(sum(e.gols),0)::integer as gols,
       coalesce(sum(e.assistencias),0)::integer as assistencias,
       p.gols_amarelo, p.gols_cinza
from public.partidas p
left join public.estatisticas_partida e on e.partida_id=p.id
group by p.id;

create or replace view public.ranking_eventos_jogadores as
with gols as (
 select jogador_id, count(*)::integer as total
 from public.partida_eventos where tipo='gol' group by jogador_id
), assistencias as (
 select assistente_id as jogador_id, count(*)::integer as total
 from public.partida_eventos where tipo='gol' and assistente_id is not null group by assistente_id
), disciplina as (
 select jogador_id,
  count(*) filter(where tipo='ausencia')::integer as ausencias,
  count(*) filter(where tipo='cartao')::integer as cartoes,
  count(*) filter(where tipo='cartao' and tipo_cartao='amarelo')::integer as cartoes_amarelos,
  count(*) filter(where tipo='cartao' and tipo_cartao='vermelho')::integer as cartoes_vermelhos
 from public.partida_eventos group by jogador_id
)
select j.id as jogador_id, j.nome,
 coalesce(g.total,0) as gols_eventos,
 coalesce(a.total,0) as assistencias_eventos,
 coalesce(d.ausencias,0) as ausencias,
 coalesce(d.cartoes,0) as cartoes,
 coalesce(d.cartoes_amarelos,0) as cartoes_amarelos,
 coalesce(d.cartoes_vermelhos,0) as cartoes_vermelhos
from public.jogadores j
left join gols g on g.jogador_id=j.id
left join assistencias a on a.jogador_id=j.id
left join disciplina d on d.jogador_id=j.id;
grant select on public.ranking_eventos_jogadores to anon, authenticated;
