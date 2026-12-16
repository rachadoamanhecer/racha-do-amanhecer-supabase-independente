/* eslint-disable prettier/prettier */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

type Confronto = { id: string; data_partida: string; gols_amarelo: number; gols_cinza: number; resultado: "VITORIA_AMARELO" | "VITORIA_CINZA" | "EMPATE"; created_at: string; updated_at: string };
const queryKey = ["confrontos"] as const;

export const Route = createFileRoute("/confrontos/")({
  component: HistoricoConfrontos,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  head: () => ({ meta: [{ title: "Histórico de Confrontos — Racha do Amanhecer" }, { name: "description", content: "Histórico e retrospecto dos confrontos entre Amarelo e Cinza." }] }),
});

function HistoricoConfrontos() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [ano, setAno] = useState("todos");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [excluir, setExcluir] = useState<Confronto | null>(null);
  const { data: partidas = [], isLoading, isError } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("confrontos").select("*").order("data_partida", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;
      return data as Confronto[];
    },
  });
  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("confrontos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey }); setExcluir(null); toast.success("Confronto excluído. Estatísticas atualizadas."); },
    onError: () => toast.error("Não foi possível excluir. Verifique sua permissão de administrador."),
  });
  const anos = useMemo(() => [...new Set(partidas.map(p => p.data_partida.slice(0,4)))].sort((a,b)=>b.localeCompare(a)), [partidas]);
  const filtradas = partidas.filter(p => (ano === "todos" || p.data_partida.startsWith(ano)) && (!inicio || p.data_partida >= inicio) && (!fim || p.data_partida <= fim));
  const resumo = filtradas.reduce((a,p) => { a.jogos++; a.amareloGols += p.gols_amarelo; a.cinzaGols += p.gols_cinza; if(p.resultado === "VITORIA_AMARELO") a.amareloVitorias++; else if(p.resultado === "VITORIA_CINZA") a.cinzaVitorias++; else a.empates++; return a; }, { jogos:0, amareloVitorias:0, cinzaVitorias:0, empates:0, amareloGols:0, cinzaGols:0 });
  const percentual = resumo.jogos ? { amarelo: resumo.amareloVitorias / resumo.jogos * 100, cinza: resumo.cinzaVitorias / resumo.jogos * 100, empate: resumo.empates / resumo.jogos * 100 } : { amarelo:0, cinza:0, empate:0 };
  const vencedor = resumo.amareloVitorias > resumo.cinzaVitorias ? "AMARELO" : resumo.cinzaVitorias > resumo.amareloVitorias ? "CINZA" : "IGUAL";

  return <main className="mx-auto max-w-6xl px-4 py-8">
    <PageHeader titulo="Histórico de Confrontos" descricao="Amarelo x Cinza — retrospecto acumulado desde o primeiro confronto.">
      {isAdmin && <Button asChild><Link to="/registrar-confronto"><Plus className="mr-2 size-4"/>Registrar confronto</Link></Button>}
    </PageHeader>
    <section className="mb-8 rounded-2xl border bg-card p-5 shadow-card">
      <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground"><Trophy className="size-4"/> Quem venceu mais no racha?</div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border-2 border-[#FFC928] bg-[#FFC928]/10 p-4"><p className="text-sm font-semibold text-muted-foreground">TIME AMARELO</p><p className="mt-1 text-4xl font-bold tabular-nums">{resumo.amareloVitorias}</p><p className="text-sm text-muted-foreground">{resumo.amareloGols} gols marcados</p></div>
        <div className="rounded-xl border bg-muted/40 p-4 text-center"><p className="text-sm font-semibold text-muted-foreground">EMPATES</p><p className="mt-1 text-4xl font-bold tabular-nums">{resumo.empates}</p><p className="text-sm text-muted-foreground">partidas</p></div>
        <div className="rounded-xl border-2 border-[#A6A6A6] bg-[#A6A6A6]/10 p-4"><p className="text-sm font-semibold text-muted-foreground">TIME CINZA</p><p className="mt-1 text-4xl font-bold tabular-nums">{resumo.cinzaVitorias}</p><p className="text-sm text-muted-foreground">{resumo.cinzaGols} gols marcados</p></div>
      </div>
      <p className="mt-4 text-center text-sm font-semibold">{vencedor === "IGUAL" ? "Retrospecto equilibrado em vitórias" : `Maior número de vitórias: Time ${vencedor}`}</p>
      <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-muted" aria-label="Percentual de vitórias, incluindo empates no total"><div className="bg-[#FFC928]" style={{width:`${percentual.amarelo}%`}}/><div className="bg-[#A6A6A6]" style={{width:`${percentual.cinza}%`}}/><div className="bg-muted-foreground/30" style={{width:`${percentual.empate}%`}}/></div>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>Amarelo: {percentual.amarelo.toFixed(1)}%</span><span>Cinza: {percentual.cinza.toFixed(1)}%</span><span>Empates: {percentual.empate.toFixed(1)}%</span></div>
    </section>
    <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {[["Partidas",resumo.jogos],["Vitórias Amarelo",resumo.amareloVitorias],["Vitórias Cinza",resumo.cinzaVitorias],["Empates",resumo.empates],["Gols Amarelo",resumo.amareloGols],["Gols Cinza",resumo.cinzaGols]].map(([label,value])=><div key={label} className="rounded-xl border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></div>)}
    </section>
    <section className="mb-5 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3">
      <div className="grid gap-1"><Label htmlFor="ano-confronto">Ano</Label><select id="ano-confronto" className="h-10 rounded-md border bg-background px-3 text-sm" value={ano} onChange={e=>setAno(e.target.value)}><option value="todos">Todos os anos</option>{anos.map(a=><option key={a} value={a}>{a}</option>)}</select></div>
      <div className="grid gap-1"><Label htmlFor="inicio-confronto">Data inicial</Label><Input id="inicio-confronto" type="date" value={inicio} onChange={e=>setInicio(e.target.value)}/></div>
      <div className="grid gap-1"><Label htmlFor="fim-confronto">Data final</Label><Input id="fim-confronto" type="date" value={fim} onChange={e=>setFim(e.target.value)}/></div>
    </section>
    {isLoading ? <p className="p-8 text-center text-muted-foreground">Carregando confrontos...</p> : isError ? <p className="rounded-xl border p-8 text-center text-destructive">Não foi possível carregar o histórico.</p> : filtradas.length === 0 ? <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">Nenhum confronto registrado neste período.</p> :
      <ul className="grid gap-3">{filtradas.map(p=><li key={p.id} className="rounded-xl border bg-card p-4 shadow-card"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="size-4"/>{new Date(p.data_partida+"T12:00:00").toLocaleDateString("pt-BR")}</div>{isAdmin && <div className="flex gap-1"><Button asChild variant="ghost" size="icon" aria-label="Editar confronto"><Link to="/registrar-confronto" search={{id:p.id}}><Pencil className="size-4"/></Link></Button><Button variant="ghost" size="icon" aria-label="Excluir confronto" onClick={()=>setExcluir(p)}><Trash2 className="size-4 text-destructive"/></Button></div>}</div><div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3"><div><span className="inline-flex rounded-md bg-[#FFC928] px-2 py-1 text-xs font-bold text-black">AMARELO</span><p className="mt-2 text-3xl font-bold tabular-nums">{p.gols_amarelo}</p></div><div className="text-center text-xs font-semibold text-muted-foreground">X</div><div className="text-right"><span className="inline-flex rounded-md bg-[#A6A6A6] px-2 py-1 text-xs font-bold text-black">CINZA</span><p className="mt-2 text-3xl font-bold tabular-nums">{p.gols_cinza}</p></div></div><p className="mt-3 border-t pt-3 text-center text-sm font-semibold">{p.resultado === "EMPATE" ? "Empate" : p.resultado === "VITORIA_AMARELO" ? "Vitória do Amarelo" : "Vitória do Cinza"}</p></li>)}</ul>}
    <AlertDialog open={!!excluir} onOpenChange={open=>!open && setExcluir(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir confronto?</AlertDialogTitle><AlertDialogDescription>O registro será removido e todo o retrospecto será recalculado automaticamente.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={()=>excluir && remover.mutate(excluir.id)}>Excluir</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </main>;
}
