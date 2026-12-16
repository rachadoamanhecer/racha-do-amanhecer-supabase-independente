import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { useAuth, useSignOut } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Racha do Amanhecer" },
      { name: "description", content: "Entre ou cadastre-se para participar do Racha do Amanhecer." },
      { property: "og:title", content: "Entrar — Racha do Amanhecer" },
      { property: "og:description", content: "Entre ou cadastre-se para participar do Racha do Amanhecer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Auth,
});

function Auth() {
  const navigate = useNavigate();
  const { email, isAdmin } = useAuth();
  const sair = useSignOut();
  const [modoCadastro, setModoCadastro] = useState(false);
  const [emailInformado, setEmailInformado] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function concluirEntrada() {
    const { data: admin, error } = await supabase.rpc("registrar_acesso");
    if (error) throw error;
    await navigate({ to: admin === true ? "/admin" : "/meu-cadastro", replace: true });
  }

  async function enviarFormulario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const emailLimpo = emailInformado.trim().toLowerCase();

    if (senha.length < 8) {
      toast.error("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (modoCadastro && senha !== confirmarSenha) {
      toast.error("As senhas não conferem.");
      return;
    }

    setCarregando(true);
    try {
      if (modoCadastro) {
        const { data, error } = await supabase.auth.signUp({
          email: emailLimpo,
          password: senha,
        });
        if (error) throw error;

        if (!data.session) {
          toast.error("O Supabase ainda está exigindo confirmação por e-mail. O administrador precisa desativar essa opção nas configurações de autenticação.");
          return;
        }

        toast.success("Cadastro criado! Agora preencha seus dados de jogador.");
        await concluirEntrada();
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: emailLimpo,
          password: senha,
        });
        if (error) throw error;
        toast.success("Acesso realizado com sucesso.");
        await concluirEntrada();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível concluir o acesso.";
      if (message.toLowerCase().includes("already registered")) {
        toast.error("Este e-mail já possui cadastro. Entre usando sua senha.");
      } else if (message.toLowerCase().includes("invalid login credentials")) {
        toast.error("E-mail ou senha incorretos.");
      } else {
        toast.error(message);
      }
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col items-center px-4 py-12 text-center">
      <BrandMark className="size-24" />
      <h1 className="mt-4 text-4xl font-bold uppercase leading-none">
        {email ? "Minha conta" : modoCadastro ? "Cadastro de jogador" : "Entrar"}
      </h1>

      {email ? (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            Você entrou como <strong className="text-foreground">{email}</strong>.
          </p>
          <div className="mt-6 grid w-full gap-2">
            {isAdmin && (
              <Button asChild>
                <Link to="/admin">Ir para a Administração</Link>
              </Button>
            )}
            <Button asChild variant={isAdmin ? "outline" : "default"}>
              <Link to="/meu-cadastro">Meu cadastro de jogador</Link>
            </Button>
            <Button variant="outline" onClick={() => void sair()}>
              Sair
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            {modoCadastro
              ? "Crie sua conta com e-mail e senha. Em seguida, você será direcionado ao cadastro de jogador."
              : "Entre com seu e-mail e senha para acessar seu cadastro de jogador."}
          </p>

          <form className="mt-6 grid w-full gap-3 text-left" onSubmit={enviarFormulario}>
            <label className="grid gap-1.5 text-sm font-medium">
              E-mail
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="seuemail@exemplo.com"
                value={emailInformado}
                onChange={(event) => setEmailInformado(event.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-base outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Senha
              <input
                type="password"
                required
                minLength={8}
                autoComplete={modoCadastro ? "new-password" : "current-password"}
                placeholder="Mínimo de 8 caracteres"
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-base outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>

            {modoCadastro && (
              <label className="grid gap-1.5 text-sm font-medium">
                Confirmar senha
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Digite a senha novamente"
                  value={confirmarSenha}
                  onChange={(event) => setConfirmarSenha(event.target.value)}
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-base outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
            )}

            <Button type="submit" className="mt-1 h-11 w-full" disabled={carregando}>
              {carregando ? "Aguarde..." : modoCadastro ? "Criar conta e continuar" : "Entrar"}
            </Button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              {modoCadastro ? "Já possui uma conta?" : "Ainda não possui cadastro?"}
            </span>
            <Button
              type="button"
              variant="link"
              className="h-auto p-0"
              onClick={() => {
                setModoCadastro((atual) => !atual);
                setSenha("");
                setConfirmarSenha("");
              }}
            >
              {modoCadastro ? "Entrar com minha conta" : "Cadastrar como jogador"}
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
