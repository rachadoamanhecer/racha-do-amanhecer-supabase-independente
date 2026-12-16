/* eslint-disable prettier/prettier */
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ChevronRight, Trophy } from "lucide-react";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatData } from "@/lib/racha";
import { partidasQuery } from "@/lib/racha-queries";

type Confronto = {
  id: string;
  data_partida: string;
  gols_amarelo: number;
  gols_cinza: number;
  resultado: "VITORIA_AMARELO" | "VITORIA_CINZA" | "EMPATE";
};

export const Route = createFileRoute("/partidas/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(partidasQuery),
  head: () => ({
    meta: [
      { title: "Histórico de Partidas — Racha do Amanhecer" },
      {
        name: "description",
        content: "Histórico das partidas semanais e dos confrontos entre Amarelo e Cinza.",
      },
      { property: "og:title", content: "Histórico de Partidas — Racha do Amanhecer" },
      {
        property: "og:description",
        content: "Histórico das partidas semanais e dos confrontos entre Amarelo e Cinza.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Partidas,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Partidas() {
  const { data: partidas } = useSuspenseQuery(partidasQuery);
  const { isAdmin } = useAuth();
  const { data: confrontos = [], isLoading, isError } = useQuery({
    queryKey: ["confrontos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("confrontos")
        .select("id, data_partida, gols_amarelo, gols_cinza, resultado")
        .order("data_partida", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Confronto[];
    },
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader titulo="Histórico de Partidas" descricao="Partidas semanais e retrospecto dos confrontos entre Amarelo e Cinza." >
        {isAdmin && (
          <Button asChild>
            <Link to="/registrar-partida">Registrar partida</Link>
          </Button>
        )}
      </PageHeader>

      <section className="mb-10 rounded-2xl border bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="size-5 text-primary" />
              <h2 className="text-xl font-bold uppercase">Histórico de Confrontos — Amarelo x Cinza</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Placar, vencedor e empates de cada confronto semanal.
            </p>
          </div>
          {isAdmin && (
            <Button asChild>
              <Link to="/registrar-confronto">Registrar confronto</Link>
            </Button>
          )}
        </div>

        {isLoading ? (
          <p className="mt-5 text-center text-sm text-muted-foreground">Carregando confrontos...</p>
        ) : isError ? (
          <p className="mt-5 rounded-lg border p-5 text-center text-sm text-destructive">
            Não foi possível carregar o histórico de confrontos.
          </p>
        ) : confrontos.length === 0 ? (
          <p className="mt-5 rounded-lg border p-6 text-center text-sm text-muted-foreground">
            Nenhum confronto registrado ainda.
          </p>
        ) : (
          <ul className="mt-5 grid gap-3">
            {confrontos.map((confronto) => (
              <li key={confronto.id} className="rounded-xl border p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" />
                  {new Date(confronto.data_partida + "T12:00:00").toLocaleDateString("pt-BR")}
                </div>
                <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div>
                    <span className="inline-flex rounded-md bg-[#FFC928] px-2 py-1 text-xs font-bold text-black">AMARELO</span>
                    <p className="mt-2 text-3xl font-bold tabular-nums">{confronto.gols_amarelo}</p>
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground">X</span>
                  <div className="text-right">
                    <span className="inline-flex rounded-md bg-[#A6A6A6] px-2 py-1 text-xs font-bold text-black">CINZA</span>
                    <p className="mt-2 text-3xl font-bold tabular-nums">{confronto.gols_cinza}</p>
                  </div>
                </div>
                <p className="mt-3 border-t pt-3 text-center text-sm font-semibold">
                  {confronto.resultado === "EMPATE"
                    ? "Empate"
                    : confronto.resultado === "VITORIA_AMARELO"
                      ? "Vitória do Amarelo"
                      : "Vitória do Cinza"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold uppercase">Partidas semanais</h2>
        {partidas.length === 0 ? (
          <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
            Nenhuma partida registrada ainda.
          </p>
        ) : (
          <ul className="grid gap-2">
            {partidas.map((p) => (
              <li key={p.id}>
                <Link
                  to="/partidas/$id"
                  params={{ id: p.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-card transition-colors hover:border-primary"
                >
                  <span className="min-w-0">
                    <span className="block font-display text-2xl font-bold leading-none">
                      {formatData(p.data_partida)}
                    </span>
                    <span className="mt-1 block truncate text-sm text-muted-foreground">
                      {p.descricao ?? "Partida semanal"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-right text-sm text-muted-foreground">
                    <span>
                      <strong className="text-foreground">{p.jogadores}</strong> jogadores
                      <br />
                      <strong className="text-foreground">{p.gols}</strong> gols
                    </span>
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
