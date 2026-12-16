/* eslint-disable prettier/prettier */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ChevronRight, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
const confrontosQueryKey = ["confrontos"] as const;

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
  const queryClient = useQueryClient();
  const [ano, setAno] = useState("todos");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [excluir, setExcluir] = useState<Confronto | null>(null);
  const { data: confrontos = [], isLoading, isError } = useQuery({
    queryKey: confrontosQueryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("confrontos")
        .select("id, data_partida, gols_amarelo, gols_cinza, resultado, created_at")
        .order("data_partida", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Confronto[];
    },
  });
  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("confrontos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: confrontosQueryKey });
      setExcluir(null);
      toast.success("Confronto excluído. O ranking foi atualizado.");
    },
    onError: () => toast.error("Não foi possível excluir. Verifique sua permissão de administrador."),
  });
  const anos = useMemo(
    () => [...new Set(confrontos.map((p) => p.data_partida.slice(0, 4)))].sort((a, b) => b.localeCompare(a)),
    [confrontos],
  );
  const confrontosFiltrados = confrontos.filter(
    (p) => (ano === "todos" || p.data_partida.startsWith(ano)) && (!inicio || p.data_partida >= inicio) && (!fim || p.data_partida <= fim),
  );

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader titulo="Histórico de Partidas" descricao="Partidas semanais e retrospecto dos confrontos entre Amarelo e Cinza.">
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
              <Link to="/registrar-confronto">
                <Plus className="mr-2 size-4" />
                Registrar confronto
              </Link>
            </Button>
          )}
        </div>

        <div className="mt-5 grid gap-3 rounded-xl border bg-background p-4 sm:grid-cols-3">
          <div className="grid gap-1">
            <Label htmlFor="ano-confronto">Ano</Label>
            <select id="ano-confronto" className="h-10 rounded-md border bg-background px-3 text-sm" value={ano} onChange={(e) => setAno(e.target.value)}>
              <option value="todos">Todos os anos</option>
              {anos.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="inicio-confronto">Data inicial</Label>
            <Input id="inicio-confronto" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="fim-confronto">Data final</Label>
            <Input id="fim-confronto" type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
          </div>
        </div>

        {isLoading ? (
          <p className="mt-5 text-center text-sm text-muted-foreground">Carregando confrontos...</p>
        ) : isError ? (
          <p className="mt-5 rounded-lg border p-5 text-center text-sm text-destructive">
            Não foi possível carregar o histórico de confrontos.
          </p>
        ) : confrontosFiltrados.length === 0 ? (
          <p className="mt-5 rounded-lg border p-6 text-center text-sm text-muted-foreground">
            Nenhum confronto registrado neste período.
          </p>
        ) : (
          <ul className="mt-5 grid gap-3">
            {confrontosFiltrados.map((confronto) => (
              <li key={confronto.id} className="rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="size-4" />
                    {new Date(confronto.data_partida + "T12:00:00").toLocaleDateString("pt-BR")}
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1">
                      <Button asChild variant="ghost" size="icon" aria-label="Editar confronto">
                        <Link to="/registrar-confronto" search={{ id: confronto.id }}>
                          <Pencil className="size-4" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Excluir confronto" onClick={() => setExcluir(confronto)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  )}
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

      <AlertDialog open={!!excluir} onOpenChange={(open) => !open && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir confronto?</AlertDialogTitle>
            <AlertDialogDescription>
              O registro será removido e o ranking de vitórias no Dashboard será recalculado automaticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => excluir && remover.mutate(excluir.id)}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
