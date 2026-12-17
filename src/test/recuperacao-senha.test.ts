import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { lerLinkRecuperacao, traduzirErroSenha, validarNovaSenha } from "@/lib/recuperacao-senha";
import { routeTree } from "@/routeTree.gen";

describe("link de redefinicao de senha", () => {
  it("so libera a troca de senha quando o link e de recuperacao", () => {
    expect(lerLinkRecuperacao("#access_token=abc&type=recovery", "")).toEqual({
      tipo: "recuperacao",
      tokenHash: null,
    });
    expect(lerLinkRecuperacao("", "?token_hash=xyz&type=recovery")).toEqual({
      tipo: "recuperacao",
      tokenHash: "xyz",
    });
    expect(lerLinkRecuperacao("#access_token=abc&type=signup", "")).toEqual({ tipo: "nenhum" });
    expect(lerLinkRecuperacao("", "")).toEqual({ tipo: "nenhum" });
  });

  it("link expirado ou ja usado vira erro, mesmo com type=recovery", () => {
    const link = lerLinkRecuperacao(
      "#error=access_denied&error_code=otp_expired&type=recovery",
      "",
    );
    expect(link.tipo).toBe("erro");
    expect(link).toHaveProperty("mensagem", expect.stringContaining("expirou"));
  });

  it("a pagina de redefinicao e publica, fora da area que exige login", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/reset-password").map((m) => m.routeId)).toEqual([
      "__root__",
      "/reset-password",
    ]);
  });
});

describe("nova senha", () => {
  it("exige 8 caracteres e confirmacao igual", () => {
    expect(validarNovaSenha("1234567", "1234567")).toMatch(/8 caracteres/);
    expect(validarNovaSenha("12345678", "12345679")).toMatch(/não conferem/);
    expect(validarNovaSenha("12345678", "12345678")).toBeNull();
  });

  it("mensagens do servico saem em portugues", () => {
    expect(
      traduzirErroSenha(new Error("New password should be different from the old password.")),
    ).toMatch(/diferente/);
    expect(traduzirErroSenha(new Error("email rate limit exceeded"))).toMatch(/Aguarde/);
    expect(traduzirErroSenha(new Error("Auth session missing!"))).toMatch(/expirou/);
  });
});
