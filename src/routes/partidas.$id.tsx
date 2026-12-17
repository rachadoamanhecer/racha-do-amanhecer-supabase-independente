import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { ehGoleiro, formatData, formatKm } from "@/lib/racha";
import { partidaQuery } from "@/lib/racha-queries";

export const Route = createFileRoute("/partidas/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(partidaQuery(params.id)),
  head: ({ loaderData }) => {
    const title = loaderData
      ? `Partida de ${formatData(loaderData.data_partida)} — Racha do Amanhecer`
      : "Partida — Racha do Amanhecer";
    const description = "Estatísticas individuais desta partida do Racha do Amanhecer.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: Partida,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Partida() {
  const { id } = Route.useParams();
  const { data: partida } = useSuspenseQuery(partidaQuery(id));
  const { isAdmin } = useAuth();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        titulo={`Partida de ${formatData(partida.data_partida)}`}
        descricao={partida.descricao ?? "Partida semanal"}
      >
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/partidas">Voltar</Link>
          </Button>
          {isAdmin && (
            <Button asChild>
              <Link to="/registrar-partida" search={{ partida: partida.id }}>
                Editar lançamentos
              </Link>
            </Button>
          )}
        </div>
      </PageHeader>

      <section className="mb-6 rounded-xl border bg-card p-4 shadow-card">
        <h2 className="mb-3 text-lg font-bold uppercase">Placar Amarelo x Cinza</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border-2 border-[#FFC928] bg-[#FFC928]/10 p-3 text-center">
            <span className="text-sm font-bold text-foreground">AMARELO</span>
            <p className="text-4xl font-bold tabular-nums">{partida.gols_amarelo}</p>
          </div>
          <div className="rounded-lg border-2 border-[#A6A6A6] bg-[#A6A6A6]/10 p-3 text-center">
            <span className="text-sm font-bold">CINZA</span>
            <p className="text-4xl font-bold tabular-nums">{partida.gols_cinza}</p>
          </div>
        </div>
      </section>

      {partida.eventos.length > 0 && (
        <section className="mb-6 grid gap-4 rounded-xl border bg-card p-4 shadow-card md:grid-cols-3">
          <div>
            <h2 className="mb-2 font-bold">Gols e assistências</h2>
            {partida.eventos.filter((e) => e.tipo === "gol").map((e) => (
              <p key={e.id} className="py-1 text-sm">
                ⚽ {e.jogador_nome}{e.assistente_nome ? <span className="text-muted-foreground"> — assistência: {e.assistente_nome}</span> : null}
              </p>
            ))}
          </div>
          <div>
            <h2 className="mb-2 font-bold">Ausências</h2>
            {partida.eventos.filter((e) => e.tipo === "ausencia").map((e) => <p key={e.id} className="py-1 text-sm">{e.jogador_nome}</p>)}
          </div>
          <div>
            <h2 className="mb-2 font-bold">Cartões</h2>
            {partida.eventos.filter((e) => e.tipo === "cartao").map((e) => <p key={e.id} className="py-1 text-sm">{e.jogador_nome} — {e.tipo_cartao === "vermelho" ? "🔴 Vermelho" : "🟨 Amarelo"}</p>)}
          </div>
        </section>
      )}

      {partida.lancamentos.length === 0 ? (
        <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          Nenhum jogador lançado nesta partida.
        </p>
      ) : (
        <div className="rounded-xl border bg-card shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Jogador</TableHead>
                <TableHead>Posição</TableHead>
                <TableHead className="text-right">Gols</TableHead>
                <TableHead className="text-right">Assist.</TableHead>
                <TableHead className="text-right">Faltas</TableHead>
                <TableHead className="text-right">Km</TableHead>
                <TableHead className="text-right">Gols sofridos</TableHead>
                <TableHead className="text-right">Defesas difíceis</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {partida.lancamentos.map((l) => {
                const goleiro = ehGoleiro(l.posicao);
                return (
                  <TableRow key={l.jogador_id}>
                    <TableCell className="font-medium">
                      <Link
                        to="/jogadores/$id"
                        params={{ id: l.jogador_id }}
                        className="hover:underline"
                      >
                        {l.nome}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {l.posicao}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{l.gols}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.assistencias}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.faltas}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {formatKm(l.km_percorridos)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {goleiro ? l.gols_sofridos : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {goleiro ? l.defesas_dificeis : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </main>
  );
}
