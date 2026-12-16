/* eslint-disable prettier/prettier */
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Flag, Footprints, Goal, Handshake, Trophy, Users } from "lucide-react";

import { RankingsGrid } from "@/components/rankings-grid";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatKm, somar } from "@/lib/racha";
import { resumoQuery } from "@/lib/racha-queries";

type Confronto = {
  id: string;
  data_partida: string;
  gols_amarelo: number;
  gols_cinza: number;
  resultado: "VITORIA_AMARELO" | "VITORIA_CINZA" | "EMPATE";
};

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(resumoQuery),
  head: () => ({
    meta: [
      { title: "Racha do Amanhecer — Dashboard" },
      {
        name: "description",
        content: "Números gerais e os melhores do Racha do Amanhecer: artilheiros, assistências e goleiros.",
      },
      { property: "og:title", content: "Racha do Amanhecer — Dashboard" },
      {
        property: "og:description",
        content: "Números gerais e os melhores do Racha do Amanhecer: artilheiros, assistências e goleiros.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Dashboard() {
  const { data } = useSuspenseQuery(resumoQuery);
  const { jogadores, totalPartidas } = data;
  const ativos = jogadores.filter((j) => j.ativo).length;
  const { data: confrontos = [], isLoading: carregandoConfrontos } = useQuery({
    queryKey: ["confrontos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("confrontos")
        .select("id, data_partida, gols_amarelo, gols_cinza, resultado");
      if (error) throw error;
      return data as Confronto[];
    },
  });
  const retrospecto = confrontos.reduce(
    (total, confronto) => {
      total.partidas += 1;
      total.golsAmarelo += confronto.gols_amarelo;
      total.golsCinza += confronto.gols_cinza;
      if (confronto.resultado === "VITORIA_AMARELO") total.vitoriasAmarelo += 1;
      else if (confronto.resultado === "VITORIA_CINZA") total.vitoriasCinza += 1;
      else total.empates += 1;
      return total;
    },
    { partidas: 0, vitoriasAmarelo: 0, vitoriasCinza: 0, empates: 0, golsAmarelo: 0, golsCinza: 0 },
  );
  const amareloNaFrente = retrospecto.vitoriasAmarelo > retrospecto.vitoriasCinza;
  const cinzaNaFrente = retrospecto.vitoriasCinza > retrospecto.vitoriasAmarelo;

  return (
    <>
      <section className="border-b bg-background">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <p className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground">
            Futebol semanal
          </p>
          <h1 className="mt-3 max-w-2xl text-5xl font-bold uppercase leading-[0.95] sm:text-7xl">
            Racha do Amanhecer
          </h1>
          <p className="mt-3 max-w-md text-muted-foreground">
            Todos os números somados desde o primeiro jogo. Nada é zerado.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/rankings">Ver rankings</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/jogadores">Jogadores</Link>
            </Button>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 pb-12 pt-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <StatCard rotulo="Jogadores ativos" valor={String(ativos)} icone={Users} destaque />
          <StatCard rotulo="Partidas registradas" valor={String(totalPartidas)} icone={CalendarDays} />
          <StatCard rotulo="Gols marcados" valor={String(somar(jogadores, "gols"))} icone={Goal} />
          <StatCard rotulo="Assistências" valor={String(somar(jogadores, "assistencias"))} icone={Handshake} />
          <StatCard rotulo="Faltas" valor={String(somar(jogadores, "faltas"))} icone={Flag} />
          <StatCard rotulo="Quilômetros percorridos" valor={formatKm(somar(jogadores, "km_percorridos"))} icone={Footprints} />
        </div>

        <section className="mt-10 rounded-2xl border bg-card p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Trophy className="size-5 text-primary" />
                <h2 className="text-2xl font-bold uppercase">Ranking de vitórias — Amarelo x Cinza</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Retrospecto acumulado de todos os confrontos registrados semanalmente.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/partidas">Ver histórico de partidas</Link>
            </Button>
          </div>
          {carregandoConfrontos ? (
            <p className="mt-5 text-sm text-muted-foreground">Carregando ranking dos times...</p>
          ) : (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className={`rounded-xl border-2 border-[#FFC928] bg-[#FFC928]/10 p-4 ${amareloNaFrente ? "ring-2 ring-[#FFC928]/40" : ""}`}>
                  <p className="text-sm font-bold text-muted-foreground">TIME AMARELO {amareloNaFrente ? "— LÍDER" : ""}</p>
                  <p className="mt-1 text-4xl font-bold tabular-nums">{retrospecto.vitoriasAmarelo}</p>
                  <p className="text-sm text-muted-foreground">vitórias · {retrospecto.golsAmarelo} gols marcados</p>
                </div>
                <div className={`rounded-xl border-2 border-[#A6A6A6] bg-[#A6A6A6]/10 p-4 ${cinzaNaFrente ? "ring-2 ring-[#A6A6A6]/40" : ""}`}>
                  <p className="text-sm font-bold text-muted-foreground">TIME CINZA {cinzaNaFrente ? "— LÍDER" : ""}</p>
                  <p className="mt-1 text-4xl font-bold tabular-nums">{retrospecto.vitoriasCinza}</p>
                  <p className="text-sm text-muted-foreground">vitórias · {retrospecto.golsCinza} gols marcados</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                <span><strong className="text-foreground">{retrospecto.partidas}</strong> confrontos</span>
                <span><strong className="text-foreground">{retrospecto.empates}</strong> empates</span>
                <span className="font-semibold text-foreground">
                  {retrospecto.partidas === 0
                    ? "Ainda não há confrontos registrados"
                    : amareloNaFrente
                      ? "Time Amarelo lidera"
                      : cinzaNaFrente
                        ? "Time Cinza lidera"
                        : "Empate no ranking de vitórias"}
                </span>
              </div>
            </>
          )}
        </section>

        <h2 className="mb-3 mt-10 text-3xl font-bold uppercase">Os melhores da história</h2>
        <RankingsGrid jogadores={jogadores} />
      </main>
    </>
  );
}
