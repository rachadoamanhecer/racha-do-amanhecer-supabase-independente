import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ChevronRight, Pencil, Plus } from "lucide-react";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { formatData } from "@/lib/racha";
import { partidasQuery } from "@/lib/racha-queries";

export const Route = createFileRoute("/partidas/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(partidasQuery),
  head: () => ({
    meta: [
      { title: "Histórico de Partidas — Racha do Amanhecer" },
      {
        name: "description",
        content: "Histórico unificado de partidas, placares e estatísticas.",
      },
    ],
  }),
  component: Partidas,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Partidas() {
  const { data: partidas } = useSuspenseQuery(partidasQuery);
  const { isAdmin } = useAuth();

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader
        titulo="Histórico de Partidas"
        descricao="Cada jogo reúne data, placar, jogadores e ocorrências em um único registro."
      >
        {isAdmin && (
          <Button asChild>
            <Link to="/registrar-partida">
              <Plus className="mr-2 size-4" /> Cadastrar partida
            </Link>
          </Button>
        )}
      </PageHeader>

      {partidas.length === 0 ? (
        <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          Nenhuma partida registrada ainda.
        </p>
      ) : (
        <ul className="grid gap-3">
          {partidas.map((p) => (
            <li key={p.id} className="rounded-xl border bg-card p-4 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" />
                  {formatData(p.data_partida)}
                </div>
                {isAdmin && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/registrar-partida" search={{ partida: p.id }}>
                      <Pencil className="mr-2 size-4" /> Editar partida
                    </Link>
                  </Button>
                )}
              </div>
              <Link
                to="/partidas/$id"
                params={{ id: p.id }}
                className="mt-3 block rounded-lg hover:opacity-80"
              >
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div>
                    <span className="inline-flex rounded-md bg-[#FFC928] px-2 py-1 text-xs font-bold text-black">
                      TIME AMARELO
                    </span>
                    <p className="mt-2 text-3xl font-bold tabular-nums">{p.gols_amarelo}</p>
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground">X</span>
                  <div className="text-right">
                    <span className="inline-flex rounded-md bg-[#A6A6A6] px-2 py-1 text-xs font-bold text-black">
                      TIME CINZA
                    </span>
                    <p className="mt-2 text-3xl font-bold tabular-nums">{p.gols_cinza}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm text-muted-foreground">
                  <span>
                    {p.descricao ?? "Partida semanal"} · {p.jogadores} jogadores · {p.gols} gols
                    registrados
                  </span>
                  <ChevronRight className="size-4 shrink-0" />
                </div>
                <p className="mt-2 text-center text-sm font-semibold">
                  {p.gols_amarelo === p.gols_cinza
                    ? "Empate"
                    : p.gols_amarelo > p.gols_cinza
                      ? "Vitória do Amarelo"
                      : "Vitória do Cinza"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
