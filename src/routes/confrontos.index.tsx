/* eslint-disable prettier/prettier */
import { createFileRoute, redirect } from "@tanstack/react-router";

import { RouteError, RouteNotFound } from "@/components/route-states";

export const Route = createFileRoute("/confrontos/")({
  beforeLoad: () => {
    throw redirect({ to: "/partidas" });
  },
  component: () => null,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  head: () => ({
    meta: [
      { title: "Histórico de Confrontos — Racha do Amanhecer" },
      {
        name: "description",
        content: "O histórico de confrontos entre Amarelo e Cinza agora está em Histórico de Partidas.",
      },
    ],
  }),
});
