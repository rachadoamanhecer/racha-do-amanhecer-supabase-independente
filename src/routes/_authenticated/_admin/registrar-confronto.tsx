import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/_admin/registrar-confronto")({
  head: () => ({
    meta: [
      { title: "Registrar Partida — Racha do Amanhecer" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RegistrarConfronto,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function RegistrarConfronto() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <PageHeader
        titulo="Cadastro unificado de partidas"
        descricao="O placar Amarelo x Cinza agora é registrado junto com a data, gols, assistências, ausências e cartões da mesma partida."
      />
      <div className="rounded-xl border bg-card p-5 shadow-card">
        <p className="text-sm text-muted-foreground">
          Não é mais necessário cadastrar o confronto separadamente. Use o cadastro único para
          manter todo o histórico no mesmo registro.
        </p>
        <Button asChild className="mt-4">
          <Link to="/registrar-partida">Cadastrar partida completa</Link>
        </Button>
      </div>
    </main>
  );
}
