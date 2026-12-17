import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { destinoAposEntrada } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  SENHA_MINIMA,
  lerLinkRecuperacao,
  traduzirErroSenha,
  validarNovaSenha,
  type LinkRecuperacao,
} from "@/lib/recuperacao-senha";

const TITULO = "Redefinir senha — Racha do Amanhecer";
const DESCRICAO = "Cadastre uma nova senha para a sua conta do Racha do Amanhecer.";

// Pagina publica: quem chega pelo link do e-mail ainda nao tem senha para entrar.
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: TITULO },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RedefinirSenha,
});

// Lido ao carregar a pagina: o cliente de contas apaga o trecho do link depois de usa-lo.
const linkAoCarregar: LinkRecuperacao | null =
  typeof window === "undefined"
    ? null
    : lerLinkRecuperacao(window.location.hash, window.location.search);

// Mantem a troca liberada se a pagina for recarregada antes de salvar. Nao e permissao:
// a gravacao so acontece com a sessao emitida pelo link do e-mail.
const MARCA = "racha:recuperacao-senha";

// O codigo do link so pode ser usado uma vez, mesmo que a tela monte duas vezes.
const verificacoes = new Map<string, Promise<boolean>>();
function verificarCodigo(tokenHash: string): Promise<boolean> {
  let verificacao = verificacoes.get(tokenHash);
  if (!verificacao) {
    verificacao = supabase.auth
      .verifyOtp({ token_hash: tokenHash, type: "recovery" })
      .then(({ error }) => !error);
    verificacoes.set(tokenHash, verificacao);
  }
  return verificacao;
}

type Estado =
  | { fase: "verificando" }
  | { fase: "pronto"; email: string }
  | { fase: "invalido"; mensagem: string };

const SEM_LINK =
  "Abra esta página pelo link que enviamos ao seu e-mail. Se ele expirou, peça um novo.";

function RedefinirSenha() {
  const navigate = useNavigate();
  const [estado, setEstado] = useState<Estado>({ fase: "verificando" });
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    const agora = lerLinkRecuperacao(window.location.hash, window.location.search);
    const link = agora.tipo !== "nenhum" ? agora : (linkAoCarregar ?? agora);

    if (link.tipo === "erro") {
      setEstado({ fase: "invalido", mensagem: link.mensagem });
      return;
    }

    const liberar = (email: string) => {
      window.sessionStorage.setItem(MARCA, "1");
      if (ativo) setEstado({ fase: "pronto", email });
    };

    // So observa a chegada pelo link de recuperacao; a troca de identidade continua no __root.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) liberar(session.user.email ?? "");
    });

    void (async () => {
      if (link.tipo === "recuperacao" && link.tokenHash) {
        const valido = await verificarCodigo(link.tokenHash);
        if (!valido) {
          if (ativo) {
            setEstado({
              fase: "invalido",
              mensagem:
                "Este link expirou ou já foi usado. Peça um novo link para redefinir a senha.",
            });
          }
          return;
        }
      }
      const { data: atual } = await supabase.auth.getSession();
      const veioDoLink =
        link.tipo === "recuperacao" || window.sessionStorage.getItem(MARCA) === "1";
      if (atual.session && veioDoLink) {
        liberar(atual.session.user.email ?? "");
      } else if (ativo) {
        setEstado((anterior) =>
          anterior.fase === "pronto" ? anterior : { fase: "invalido", mensagem: SEM_LINK },
        );
      }
    })();

    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalida = validarNovaSenha(senha, confirmacao);
    if (invalida) {
      setErro(invalida);
      return;
    }
    setErro(null);
    setSalvando(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) throw error;
      window.sessionStorage.removeItem(MARCA);
      toast.success("Senha cadastrada com sucesso.");
      // O papel vem do banco (registrar_acesso); nada aqui cria ou altera permissoes.
      const destino = await destinoAposEntrada().catch(() => "/auth" as const);
      await navigate({ to: destino, replace: true });
    } catch (error) {
      setErro(traduzirErroSenha(error));
    } finally {
      setSalvando(false);
    }
  }

  const campo =
    "h-11 w-full rounded-md border border-input bg-background px-3 text-base outline-hidden ring-offset-background focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <main className="mx-auto flex max-w-sm flex-col items-center px-4 py-12 text-center">
      <BrandMark className="size-24" />
      <h1 className="mt-4 text-4xl font-bold uppercase leading-none">Nova senha</h1>

      {estado.fase === "verificando" && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Conferindo o link de redefinição...
        </p>
      )}

      {estado.fase === "invalido" && (
        <>
          <p className="mt-3 text-sm text-muted-foreground" role="alert">
            {estado.mensagem}
          </p>
          <Button asChild className="mt-6 h-11 w-full">
            <Link to="/auth">Voltar para Entrar</Link>
          </Button>
        </>
      )}

      {estado.fase === "pronto" && (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            Cadastre a nova senha da conta{" "}
            <strong className="break-all text-foreground">{estado.email}</strong>.
          </p>
          <form className="mt-6 grid w-full gap-3 text-left" onSubmit={salvar} noValidate>
            <label className="grid gap-1.5 text-sm font-medium">
              Nova senha
              <input
                type="password"
                required
                autoComplete="new-password"
                placeholder={`Mínimo de ${SENHA_MINIMA} caracteres`}
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                className={campo}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Confirmar nova senha
              <input
                type="password"
                required
                autoComplete="new-password"
                placeholder="Digite a senha novamente"
                value={confirmacao}
                onChange={(event) => setConfirmacao(event.target.value)}
                className={campo}
              />
            </label>
            {erro && (
              <p className="text-sm text-destructive" role="alert">
                {erro}
              </p>
            )}
            <Button type="submit" className="mt-1 h-11 w-full" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar nova senha"}
            </Button>
          </form>
        </>
      )}
    </main>
  );
}
