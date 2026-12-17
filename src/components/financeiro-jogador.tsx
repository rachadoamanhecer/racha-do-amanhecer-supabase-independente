import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { definirParcela, financeiroQuery } from "@/lib/financeiro";
import { resumoFinanceiro, rotuloParcela, type Parcela } from "@/lib/racha";
import { RACHA_KEY } from "@/lib/racha-queries";
import { cn } from "@/lib/utils";

const dataPagamento = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/**
 * Mensalidades do jogador. Visivel para o administrador e para o proprio jogador;
 * so o administrador confirma ou desfaz pagamentos.
 */
export function FinanceiroJogador({ jogadorId }: { jogadorId: string }) {
  const { userId, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { data } = useQuery(financeiroQuery(jogadorId, userId));
  const [anoEscolhido, setAnoEscolhido] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<Parcela | null>(null);
  const [dataEscolhida, setDataEscolhida] = useState("");

  const alterar = useMutation({
    mutationFn: ({ parcela, data }: { parcela: Parcela; data: string }) =>
      definirParcela(parcela.id, !parcela.pago, parcela.pago ? null : data),
    onSuccess: async (_d, { parcela: p }) => {
      await queryClient.invalidateQueries({ queryKey: RACHA_KEY });
      toast.success(
        p.pago
          ? `Pagamento da parcela ${rotuloParcela(p.numero_parcela)} desfeito.`
          : `Parcela ${rotuloParcela(p.numero_parcela)} confirmada como paga.`,
      );
    },
    onError: () => toast.error("Não foi possível alterar a parcela."),
  });

  // Sem parcelas visiveis: quem esta vendo nao e o administrador nem o dono do cadastro.
  if (!data || data.parcelas.length === 0) return null;

  const anos = [...new Set(data.parcelas.map((p) => p.ano_referencia))].sort((a, b) => b - a);
  const ano = anoEscolhido ?? data.anoAtual;
  const parcelas = data.parcelas.filter((p) => p.ano_referencia === ano);
  const resumo = resumoFinanceiro(parcelas);

  return (
    <section className="mt-8" aria-labelledby="financeiro-titulo">
      <h2 id="financeiro-titulo" className="mb-3 text-3xl font-bold uppercase">
        Financeiro – Mensalidades do Racha
      </h2>
      <div className="rounded-xl border bg-card p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{resumo.total} parcelas no ano</p>
            <p className="mt-1 text-lg font-semibold">
              <span className="tabular-nums">{resumo.pagas}</span>{" "}
              {resumo.pagas === 1 ? "paga" : "pagas"}
              <span className="text-muted-foreground"> · </span>
              <span className="tabular-nums">{resumo.pendentes}</span>{" "}
              {resumo.pendentes === 1 ? "pendente" : "pendentes"}
            </p>
          </div>
          {anos.length > 1 && (
            <Select value={String(ano)} onValueChange={(v) => setAnoEscolhido(Number(v))}>
              <SelectTrigger className="w-28" aria-label="Ano das parcelas">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {anos.map((a) => (
                  <SelectItem key={a} value={String(a)}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Parcelas pagas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={resumo.percentual}
            className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-pago transition-[width]"
              style={{ width: `${resumo.percentual}%` }}
            />
          </div>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{resumo.percentual}%</span>
        </div>

        <h3 className="mt-5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Parcelas de {ano}
        </h3>
        <ul className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-10">
          {parcelas.map((p) => {
            const rotulo = rotuloParcela(p.numero_parcela);
            const classes = cn(
              "flex aspect-square w-full flex-col items-center justify-center rounded-lg border text-lg font-bold tabular-nums",
              p.pago
                ? "border-pago bg-pago text-pago-foreground"
                : "border-input bg-background text-foreground",
            );
            const conteudo = (
              <>
                {rotulo}
                <span className="flex h-4 items-center text-[10px] font-medium uppercase leading-none">
                  {p.pago ? <Check className="size-3.5" aria-hidden="true" /> : "—"}
                </span>
              </>
            );
            const descricao = `Parcela ${rotulo}: ${p.pago ? "paga" : "pendente"}`;
            return (
              <li key={p.id}>
                {isAdmin ? (
                  <button
                    type="button"
                    aria-label={descricao}
                    disabled={alterar.isPending}
                    onClick={() => {
                      setAlvo(p);
                      const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
                      setDataEscolhida(p.data_pagamento?.slice(0, 10) ?? hoje);
                    }}
                    className={cn(
                      classes,
                      "cursor-pointer transition-shadow hover:ring-3 hover:ring-ring/40 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                    )}
                  >
                    {conteudo}
                  </button>
                ) : (
                  <div role="img" aria-label={descricao} className={classes}>
                    {conteudo}
                  </div>
                )}
                {p.pago && p.data_pagamento && (
                  <p className="mt-1 text-center text-[10px] leading-tight text-muted-foreground">
                    {dataPagamento(p.data_pagamento)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm bg-pago" aria-hidden="true" /> Paga
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-input bg-background" aria-hidden="true" />{" "}
            Pendente
          </span>
          {isAdmin && <span>Toque em uma parcela para confirmar ou desfazer o pagamento.</span>}
        </p>
      </div>

      <AlertDialog open={alvo !== null} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {alvo?.pago ? "Desfazer pagamento" : "Confirmar pagamento"} da parcela{" "}
              {alvo ? rotuloParcela(alvo.numero_parcela) : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {alvo?.pago
                ? `A parcela de ${alvo.ano_referencia} volta a ficar pendente.${
                    alvo.data_pagamento
                      ? ` Pagamento confirmado em ${dataPagamento(alvo.data_pagamento)}.`
                      : ""
                  }`
                : `A parcela de ${alvo?.ano_referencia ?? ""} será marcada como paga na data informada abaixo.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {alvo && !alvo.pago && (
            <label className="grid gap-2 text-sm font-medium">
              Data do pagamento
              <input
                type="date"
                value={dataEscolhida}
                onChange={(e) => setDataEscolhida(e.target.value)}
                required
                className="h-10 rounded-md border border-input bg-background px-3"
              />
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (alvo && !alvo.pago && !dataEscolhida) {
                  toast.error("Informe a data em que o pagamento foi realizado.");
                  return;
                }
                if (alvo) alterar.mutate({ parcela: alvo, data: dataEscolhida });
                setAlvo(null);
              }}
            >
              {alvo?.pago ? "Desfazer pagamento" : "Confirmar pagamento"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
