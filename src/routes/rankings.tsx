import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { RankingsGrid } from "@/components/rankings-grid";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { resumoQuery } from "@/lib/racha-queries";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/rankings")({
  loader: ({ context }) => context.queryClient.ensureQueryData(resumoQuery),
  head: () => ({
    meta: [
      { title: "Rankings — Racha do Amanhecer" },
      {
        name: "description",
        content: "Top 3 artilheiros, assistentes e goleiros de toda a história do Racha do Amanhecer.",
      },
      { property: "og:title", content: "Rankings — Racha do Amanhecer" },
      {
        property: "og:description",
        content: "Top 3 artilheiros, assistentes e goleiros de toda a história do Racha do Amanhecer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Rankings,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Rankings() {
  const { data } = useSuspenseQuery(resumoQuery);
  const eventos = useQuery({
    queryKey: ["ranking-eventos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ranking_eventos_jogadores").select("*");
      if (error) throw error;
      return data;
    },
  });
  const ordenar = (campo: "gols_eventos" | "assistencias_eventos" | "ausencias" | "cartoes") =>
    [...(eventos.data ?? [])].filter((j) => (j[campo] ?? 0) > 0).sort((a, b) => (b[campo] ?? 0) - (a[campo] ?? 0) || (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR"));
  const listaRanking = (titulo: string, campo: "gols_eventos" | "assistencias_eventos" | "ausencias" | "cartoes") => (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <h2 className="mb-3 text-lg font-bold uppercase">{titulo}</h2>
      {eventos.isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p> :
        ordenar(campo).length === 0 ? <p className="text-sm text-muted-foreground">Sem registros.</p> :
        <ol className="grid gap-2">{ordenar(campo).map((j, i) => (
          <li key={j.jogador_id} className="flex items-center justify-between gap-3 border-b pb-2 last:border-0">
            <span className="min-w-0 truncate">{i + 1}. {j.nome}</span>
            <span className="text-right"><strong className="tabular-nums">{j[campo] ?? 0}</strong>{campo === "cartoes" && <small className="block text-xs text-muted-foreground">{j.cartoes_amarelos ?? 0} amarelos · {j.cartoes_vermelhos ?? 0} vermelhos</small>}</span>
          </li>
        ))}</ol>}
    </section>
  );
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        titulo="Rankings"
        descricao="Acumulados desde o início do racha. Só entram jogadores ativos."
      />
      <RankingsGrid jogadores={data.jogadores} />
      <p className="mt-6 text-sm text-muted-foreground">
        Goleiros: vence quem sofreu menos gols; no empate, a menor média de gols sofridos por partida.
      </p>
      <h2 className="mb-3 mt-10 text-2xl font-bold uppercase">Rankings das partidas</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {listaRanking("Artilharia", "gols_eventos")}
        {listaRanking("Assistências", "assistencias_eventos")}
        {listaRanking("Ausências", "ausencias")}
        {listaRanking("Cartões recebidos", "cartoes")}
      </div>
      {eventos.data && eventos.data.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          Os cartões amarelos e vermelhos são contabilizados separadamente no banco de dados.
        </p>
      )}
    </main>
  );
}
