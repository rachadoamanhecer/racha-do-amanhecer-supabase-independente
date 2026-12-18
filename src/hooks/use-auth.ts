import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export interface AuthState {
  userId: string | null;
  email: string | null;
  isAdmin: boolean;
}

export const SIGNED_OUT: AuthState = { userId: null, email: null, isAdmin: false };

export const authQuery = queryOptions({
  queryKey: ["auth"],
  queryFn: async (): Promise<AuthState> => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return SIGNED_OUT;
    // Registra o perfil; somente a conta administrativa designada pode assumir o primeiro acesso administrativo.
    const { data: isAdmin } = await supabase.rpc("registrar_acesso");
    return { userId: user.id, email: user.email ?? "", isAdmin: isAdmin === true };
  },
  staleTime: 5 * 60 * 1000,
});

/** Para onde vai quem acabou de entrar. O papel vem do banco, nunca do navegador. */
export async function destinoAposEntrada(): Promise<"/admin" | "/meu-cadastro"> {
  const { data: admin, error } = await supabase.rpc("registrar_acesso");
  if (error) throw error;
  return admin === true ? "/admin" : "/meu-cadastro";
}

/** Sessao atual para mostrar ou esconder controles; o banco confere a permissao em cada gravacao. */
export function useAuth(): AuthState & { carregando: boolean } {
  const { data, isPending } = useQuery(authQuery);
  return { ...(data ?? SIGNED_OUT), carregando: isPending };
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    queryClient.setQueryData(authQuery.queryKey, SIGNED_OUT);
    await navigate({ to: "/", replace: true });
  };
}
