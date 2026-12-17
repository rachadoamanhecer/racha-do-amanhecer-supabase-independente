import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  ehGoleiro,
  parseInteiro,
  parseKm,
  type Lancamento,
  type PartidaDetalhe,
  type PartidaEvento,
} from "@/lib/racha";
import { RACHA_KEY, partidaQuery, resumoQuery } from "@/lib/racha-queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/_admin/registrar-partida")({
  validateSearch: (s: Record<string, unknown>): { partida?: string } => {
    const p = s["partida"];
    return typeof p === "string" && UUID.test(p) ? { partida: p } : {};
  },
  loaderDeps: ({ search }) => ({ partida: search.partida }),
  // Sempre busca dados novos: o formulario nasce do que esta gravado agora.
  loader: async ({ context, deps }) => {
    const [resumo, partida] = await Promise.all([
      context.queryClient.fetchQuery(resumoQuery),
      deps.partida ? context.queryClient.fetchQuery(partidaQuery(deps.partida)) : null,
    ]);
    return { jogadores: resumo.jogadores, partida };
  },
  head: () => ({
    meta: [
      { title: "Registrar Partida — Racha do Amanhecer" },
      { name: "description", content: "Lançamento das estatísticas da partida semanal." },
      { property: "og:title", content: "Registrar Partida — Racha do Amanhecer" },
      { property: "og:description", content: "Lançamento das estatísticas da partida semanal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RegistrarPartida,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Campo = "gols" | "assistencias" | "faltas" | "km_percorridos" | "gols_sofridos" | "defesas_dificeis";

const CAMPOS_LINHA: { campo: Campo; rotulo: string }[] = [
  { campo: "faltas", rotulo: "Faltas" },
  { campo: "km_percorridos", rotulo: "Km" },
];
const CAMPOS_GOLEIRO: { campo: Campo; rotulo: string }[] = [
  { campo: "gols_sofridos", rotulo: "Gols sofridos" },
  { campo: "defesas_dificeis", rotulo: "Defesas difíceis" },
];

interface Linha {
  participou: boolean;
  valores: Record<Campo, string>;
}

interface JogadorLinha {
  id: string;
  nome: string;
  posicao: string;
}

const VAZIA: Record<Campo, string> = {
  gols: "",
  assistencias: "",
  faltas: "",
  km_percorridos: "",
  gols_sofridos: "",
  defesas_dificeis: "",
};

function hoje(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function RegistrarPartida() {
  const { jogadores, partida } = Route.useLoaderData();

  // Jogadores ativos, mais quem ja esta lancado nesta partida (mesmo se hoje inativo).
  const lancados = new Set([
    ...(partida?.lancamentos.map((l) => l.jogador_id) ?? []),
    ...(partida?.eventos.flatMap((e) => [e.jogador_id, e.assistente_id].filter((id): id is string => !!id)) ?? []),
  ]);
  const lista: JogadorLinha[] = jogadores
    .filter((j) => j.ativo || lancados.has(j.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return <Formulario key={partida?.id ?? "nova"} jogadores={lista} partida={partida} />;
}

function Formulario({
  jogadores,
  partida,
}: {
  jogadores: JogadorLinha[];
  partida: PartidaDetalhe | null;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [data, setData] = useState(partida?.data_partida ?? hoje);
  const [descricao, setDescricao] = useState(partida?.descricao ?? "");
  const [golsAmarelo, setGolsAmarelo] = useState(String(partida?.gols_amarelo ?? 0));
  const [golsCinza, setGolsCinza] = useState(String(partida?.gols_cinza ?? 0));
  const resultadoInicial = Number(partida?.gols_amarelo ?? 0) > Number(partida?.gols_cinza ?? 0) ? "amarelo" : Number(partida?.gols_cinza ?? 0) > Number(partida?.gols_amarelo ?? 0) ? "cinza" : "empate";
  const [vencedor, setVencedor] = useState<"amarelo" | "cinza" | "empate">(resultadoInicial);
  const [eventos, setEventos] = useState<PartidaEvento[]>(() => partida?.eventos ?? []);
  const [erros, setErros] = useState<Set<string>>(new Set());
  const [linhas, setLinhas] = useState<Record<string, Linha>>(() => {
    const inicial: Record<string, Linha> = {};
    for (const j of jogadores) inicial[j.id] = { participou: false, valores: { ...VAZIA } };
    for (const l of partida?.lancamentos ?? []) {
      inicial[l.jogador_id] = {
        participou: true,
        valores: {
          gols: String(l.gols),
          assistencias: String(l.assistencias),
          faltas: String(l.faltas),
          km_percorridos: String(l.km_percorridos).replace(".", ","),
          gols_sofridos: String(l.gols_sofridos),
          defesas_dificeis: String(l.defesas_dificeis),
        },
      };
    }
    return inicial;
  });

  const linhaDe = (id: string): Linha => linhas[id] ?? { participou: false, valores: { ...VAZIA } };
  const ausentes = new Set(eventos.filter((e) => e.tipo === "ausencia").map((e) => e.jogador_id));
  const participantes = jogadores.filter((j) => linhaDe(j.id).participou && !ausentes.has(j.id));

  function alterar(id: string, mudanca: Partial<Linha>) {
    setLinhas((atual) => ({ ...atual, [id]: { ...linhaDe(id), ...mudanca } }));
  }

  function adicionarEvento(tipo: PartidaEvento["tipo"]) {
    setEventos((atuais) => [...atuais, {
      tipo,
      jogador_id: "",
      assistente_id: null,
      tipo_cartao: tipo === "cartao" ? "amarelo" : null,
    }]);
  }

  function alterarEvento(index: number, mudanca: Partial<PartidaEvento>) {
    setEventos((atuais) => atuais.map((evento, i) => i === index ? { ...evento, ...mudanca } : evento));
  }

  function removerEvento(index: number) {
    setEventos((atuais) => atuais.filter((_, i) => i !== index));
  }

  function marcarTodos(participou: boolean) {
    setLinhas((atual) => {
      const novo: Record<string, Linha> = {};
      for (const j of jogadores) {
        novo[j.id] = { ...(atual[j.id] ?? { valores: { ...VAZIA } }), participou };
      }
      return novo;
    });
  }

  const salvar = useMutation({
    mutationFn: async (estatisticas: Lancamento[]) => {
      const { data: id, error } = await supabase.rpc("salvar_partida_completa", {
        _partida_id: partida?.id ?? null,
        _data_partida: data,
        _descricao: descricao || null,
        _estatisticas: estatisticas.map((e) => ({ ...e })),
        _gols_amarelo: Number(golsAmarelo),
        _gols_cinza: Number(golsCinza),
        _eventos: eventos.filter((e) => e.jogador_id).map((e) => ({
          tipo: e.tipo,
          jogador_id: e.jogador_id,
          assistente_id: e.tipo === "gol" ? e.assistente_id : null,
          tipo_cartao: e.tipo === "cartao" ? e.tipo_cartao : null,
        })),
      });
      if (error) throw error;
      return id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: RACHA_KEY });
      toast.success("Partida salva. Totais e rankings atualizados.");
      await navigate({ to: "/partidas/$id", params: { id } });
    },
    onError: () => toast.error("Não foi possível salvar a partida."),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("partidas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: RACHA_KEY });
      toast.success("Partida excluída.");
      await navigate({ to: "/partidas" });
    },
    onError: () => toast.error("Não foi possível excluir a partida."),
  });

  function enviar() {
    if (!data) {
      toast.error("Informe a data da partida.");
      return;
    }
    if (!/^\d{1,4}$/.test(golsAmarelo) || !/^\d{1,4}$/.test(golsCinza)) {
      toast.error("Informe um placar válido para Amarelo e Cinza.");
      return;
    }
    const resultadoPlacar = Number(golsAmarelo) > Number(golsCinza) ? "amarelo" : Number(golsCinza) > Number(golsAmarelo) ? "cinza" : "empate";
    if (vencedor !== resultadoPlacar) {
      toast.error("O vencedor selecionado precisa corresponder ao placar informado.");
      return;
    }
    if (participantes.length === 0) {
      toast.error("Selecione ao menos um jogador participante.");
      return;
    }
    if (eventos.some((e) => !e.jogador_id || (e.tipo === "cartao" && !e.tipo_cartao))) {
      toast.error("Selecione o jogador de cada gol, ausência e cartão registrado.");
      return;
    }
    const totalGolsInformados = eventos.filter((e) => e.tipo === "gol" && e.jogador_id).length;
    if (totalGolsInformados !== Number(golsAmarelo) + Number(golsCinza) && (eventos.some((e) => e.tipo === "gol") || !partida)) {
      toast.error("A quantidade de gols identificados deve ser igual à soma do placar Amarelo x Cinza.");
      return;
    }
    const novosErros = new Set<string>();
    const estatisticas: Lancamento[] = participantes.map((j) => {
      const { valores } = linhaDe(j.id);
      const ler = (campo: Campo) => {
        const usado = ehGoleiro(j.posicao) || !CAMPOS_GOLEIRO.some((c) => c.campo === campo);
        if (!usado) return 0;
        const n = campo === "km_percorridos" ? parseKm(valores[campo]) : parseInteiro(valores[campo]);
        if (n === null) novosErros.add(`${j.id}:${campo}`);
        return n ?? 0;
      };
      return {
        jogador_id: j.id,
        gols: ler("gols"),
        assistencias: ler("assistencias"),
        faltas: ler("faltas"),
        km_percorridos: ler("km_percorridos"),
        gols_sofridos: ler("gols_sofridos"),
        defesas_dificeis: ler("defesas_dificeis"),
      };
    });
    setErros(novosErros);
    if (novosErros.size > 0) {
      toast.error(
        "Revise os campos em vermelho: use números sem sinal de menos; só os quilômetros aceitam vírgula.",
      );
      return;
    }
    salvar.mutate(estatisticas);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        titulo={partida ? "Editar Partida" : "Registrar Partida"}
        descricao="Marque quem jogou e preencha os números. Campo vazio vale zero."
      >
        {partida && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-destructive">
                Excluir partida
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir esta partida?</AlertDialogTitle>
                <AlertDialogDescription>
                  Todos os lançamentos desta partida serão removidos e os totais recalculados. Esta
                  ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => excluir.mutate(partida.id)}>
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </PageHeader>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        <div className="grid gap-4 rounded-xl border bg-card p-4 shadow-card sm:grid-cols-[12rem_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor="data-partida">Data da partida</Label>
            <Input
              id="data-partida"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="descricao-partida">Descrição (opcional)</Label>
            <Input
              id="descricao-partida"
              value={descricao}
              maxLength={300}
              placeholder="Ex.: Racha de sábado"
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>
        </div>

        <section className="mt-5 rounded-xl border bg-card p-4 shadow-card">
          <h2 className="mb-3 text-lg font-bold uppercase">Placar do confronto</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <label className="grid gap-1.5 rounded-lg border-2 border-[#FFC928] bg-[#FFC928]/10 p-3 text-sm font-semibold">
              <span className="text-black">TIME AMARELO</span>
              <Input type="number" min="0" max="9999" value={golsAmarelo} onChange={(e) => { setGolsAmarelo(e.target.value); setVencedor(Number(e.target.value) > Number(golsCinza) ? "amarelo" : Number(e.target.value) < Number(golsCinza) ? "cinza" : "empate"); }} className="h-14 bg-background text-center text-3xl font-bold" />
            </label>
            <span className="pb-5 text-center text-sm font-bold text-muted-foreground">X</span>
            <label className="grid gap-1.5 rounded-lg border-2 border-[#A6A6A6] bg-[#A6A6A6]/10 p-3 text-sm font-semibold">
              <span>TIME CINZA</span>
              <Input type="number" min="0" max="9999" value={golsCinza} onChange={(e) => { setGolsCinza(e.target.value); setVencedor(Number(golsAmarelo) > Number(e.target.value) ? "amarelo" : Number(golsAmarelo) < Number(e.target.value) ? "cinza" : "empate"); }} className="h-14 bg-background text-center text-3xl font-bold" />
            </label>
          </div>
          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-semibold">Resultado / time vencedor</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {([{ value: "amarelo", label: "Vitória do Amarelo" }, { value: "cinza", label: "Vitória do Cinza" }, { value: "empate", label: "Empate" }] as const).map((opcao) => (
                <label key={opcao.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium ${vencedor === opcao.value ? "border-primary bg-primary/10" : ""}`}>
                  <input type="radio" name="vencedor" value={opcao.value} checked={vencedor === opcao.value} onChange={() => setVencedor(opcao.value)} />
                  {opcao.label}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="mt-5 grid gap-4 rounded-xl border bg-card p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold uppercase">Gols e assistências</h2>
            <Button type="button" size="sm" onClick={() => adicionarEvento("gol")}>+ Adicionar gol</Button>
          </div>
          {eventos.map((evento, index) => evento.tipo === "gol" ? (
            <div key={evento.id ?? index} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_auto]">
              <label className="grid gap-1 text-sm">Quem fez o gol?
                <select className="h-10 rounded-md border bg-background px-3" value={evento.jogador_id} onChange={(e) => alterarEvento(index, { jogador_id: e.target.value })}>
                  <option value="">Selecione o jogador</option>
                  {jogadores.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm">Quem deu a assistência?
                <select className="h-10 rounded-md border bg-background px-3" value={evento.assistente_id ?? ""} onChange={(e) => alterarEvento(index, { assistente_id: e.target.value || null })}>
                  <option value="">Sem assistência</option>
                  {jogadores.filter((j) => j.id !== evento.jogador_id).map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}
                </select>
              </label>
              <Button type="button" variant="ghost" size="sm" onClick={() => removerEvento(index)}>Remover</Button>
            </div>
          ) : null)}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <h3 className="font-semibold">Ausências</h3>
            <Button type="button" size="sm" variant="outline" onClick={() => adicionarEvento("ausencia")}>+ Registrar ausência</Button>
          </div>
          {eventos.map((evento, index) => evento.tipo === "ausencia" ? (
            <div key={evento.id ?? index} className="flex flex-wrap items-center gap-2">
              <select className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3" value={evento.jogador_id} onChange={(e) => alterarEvento(index, { jogador_id: e.target.value })}>
                <option value="">Selecione o jogador ausente</option>
                {jogadores.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}
              </select>
              <Button type="button" variant="ghost" size="sm" onClick={() => removerEvento(index)}>Remover</Button>
            </div>
          ) : null)}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <h3 className="font-semibold">Cartões</h3>
            <Button type="button" size="sm" variant="outline" onClick={() => adicionarEvento("cartao")}>+ Registrar cartão</Button>
          </div>
          {eventos.map((evento, index) => evento.tipo === "cartao" ? (
            <div key={evento.id ?? index} className="grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
              <select className="h-10 rounded-md border bg-background px-3" value={evento.jogador_id} onChange={(e) => alterarEvento(index, { jogador_id: e.target.value })}>
                <option value="">Selecione o jogador</option>
                {jogadores.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}
              </select>
              <select className="h-10 rounded-md border bg-background px-3" value={evento.tipo_cartao ?? "amarelo"} onChange={(e) => alterarEvento(index, { tipo_cartao: e.target.value as "amarelo" | "vermelho" })}>
                <option value="amarelo">Amarelo</option>
                <option value="vermelho">Vermelho</option>
              </select>
              <Button type="button" variant="ghost" size="sm" onClick={() => removerEvento(index)}>Remover</Button>
            </div>
          ) : null)}
        </section>

        <div className="mb-3 mt-8 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl font-bold uppercase leading-none">
            Jogadores{" "}
            <span className="text-lg text-muted-foreground">
              ({participantes.length} de {jogadores.length})
            </span>
          </h2>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => marcarTodos(true)}>
              Marcar todos
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => marcarTodos(false)}>
              Desmarcar todos
            </Button>
          </div>
        </div>

        {jogadores.length === 0 ? (
          <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
            Cadastre os jogadores na{" "}
            <Link to="/admin" className="font-medium text-foreground underline decoration-primary decoration-2">
              Administração
            </Link>{" "}
            antes de registrar uma partida.
          </p>
        ) : (
          <ul className="grid gap-2">
            {jogadores.map((j) => {
              const linha = linhaDe(j.id);
              const campos = ehGoleiro(j.posicao)
                ? [...CAMPOS_LINHA, ...CAMPOS_GOLEIRO]
                : CAMPOS_LINHA;
              return (
                <li
                  key={j.id}
                  className={`grid gap-3 rounded-xl border bg-card p-3 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:items-center ${
                    linha.participou ? "border-primary/60 shadow-card" : ""
                  }`}
                >
                  <label className="flex min-w-0 cursor-pointer items-center gap-3">
                    <Checkbox
                      checked={linha.participou}
                      aria-label={`${j.nome} participou`}
                      onCheckedChange={(v) => alterar(j.id, { participou: v === true })}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{j.nome}</span>
                      <Badge variant={ehGoleiro(j.posicao) ? "default" : "secondary"}>
                        {j.posicao}
                      </Badge>
                    </span>
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                    {campos.map(({ campo, rotulo }) => {
                      const invalido = erros.has(`${j.id}:${campo}`);
                      return (
                        <label key={campo} className="grid gap-1 text-xs text-muted-foreground">
                          {rotulo}
                          <Input
                            aria-label={`${rotulo} de ${j.nome}`}
                            aria-invalid={invalido}
                            inputMode={campo === "km_percorridos" ? "decimal" : "numeric"}
                            placeholder="0"
                            disabled={!linha.participou}
                            value={linha.valores[campo]}
                            className={`h-10 text-base tabular-nums text-foreground ${
                              invalido ? "border-destructive ring-1 ring-destructive" : ""
                            }`}
                            onChange={(e) =>
                              alterar(j.id, {
                                valores: { ...linha.valores, [campo]: e.target.value },
                              })
                            }
                          />
                        </label>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="sticky bottom-0 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-4 py-3">
          <Button asChild type="button" variant="outline">
            <Link to="/partidas">Cancelar</Link>
          </Button>
          <Button type="submit" disabled={salvar.isPending || jogadores.length === 0}>
            {salvar.isPending ? "Salvando..." : "Salvar partida"}
          </Button>
        </div>
      </form>
    </main>
  );
}
