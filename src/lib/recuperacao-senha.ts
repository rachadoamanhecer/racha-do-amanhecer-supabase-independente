// Regras do fluxo "Esqueci minha senha": leitura do link do e-mail, validacao da nova senha
// e mensagens em portugues. Puras, testadas em src/test/recuperacao-senha.test.ts.

export const SENHA_MINIMA = 8;

export type LinkRecuperacao =
  | { tipo: "recuperacao"; tokenHash: string | null }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "nenhum" };

/** Interpreta o que o link do e-mail trouxe no endereco (apos # e apos ?). */
export function lerLinkRecuperacao(hash: string, search: string): LinkRecuperacao {
  const doHash = new URLSearchParams(hash.replace(/^#/, ""));
  const daBusca = new URLSearchParams(search.replace(/^\?/, ""));
  const ler = (chave: string) => doHash.get(chave) ?? daBusca.get(chave);

  const codigoErro = ler("error_code") ?? ler("error");
  if (codigoErro) {
    return {
      tipo: "erro",
      mensagem:
        codigoErro === "otp_expired"
          ? "Este link expirou ou já foi usado. Peça um novo link para redefinir a senha."
          : "Este link de redefinição não é válido. Peça um novo link.",
    };
  }
  if (ler("type") === "recovery") {
    return { tipo: "recuperacao", tokenHash: daBusca.get("token_hash") };
  }
  return { tipo: "nenhum" };
}

/** Devolve a mensagem de erro da nova senha, ou null quando ela pode ser gravada. */
export function validarNovaSenha(senha: string, confirmacao: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha !== confirmacao) return "As senhas não conferem.";
  return null;
}

/** Traduz as respostas do servico de contas para o usuario. */
export function traduzirErroSenha(error: unknown): string {
  const texto = (error instanceof Error ? error.message : "").toLowerCase();
  if (texto.includes("rate limit") || texto.includes("security purposes")) {
    return "Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente de novo.";
  }
  if (texto.includes("different from the old")) {
    return "A nova senha precisa ser diferente da senha atual.";
  }
  if (
    texto.includes("weak") ||
    texto.includes("pwned") ||
    texto.includes("should contain") ||
    texto.includes("at least")
  ) {
    return "Essa senha é fraca ou muito comum. Escolha uma senha mais forte.";
  }
  if (texto.includes("session") || texto.includes("expired") || texto.includes("invalid")) {
    return "Este link expirou ou já foi usado. Peça um novo link para redefinir a senha.";
  }
  if (texto.includes("fetch") || texto.includes("network")) {
    return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  }
  return "Não foi possível concluir. Tente de novo em instantes.";
}
