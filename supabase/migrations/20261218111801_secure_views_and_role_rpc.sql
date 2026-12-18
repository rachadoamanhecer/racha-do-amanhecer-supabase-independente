CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL OR _user_id IS DISTINCT FROM auth.uid() THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = _role
    )
  END
$function$;

ALTER VIEW public.resumo_partidas SET (security_invoker = true);
ALTER VIEW public.ranking_eventos_jogadores SET (security_invoker = true);

REVOKE ALL ON public.resumo_partidas FROM anon, authenticated;
REVOKE ALL ON public.ranking_eventos_jogadores FROM anon, authenticated;
GRANT SELECT ON public.resumo_partidas TO service_role;
GRANT SELECT ON public.ranking_eventos_jogadores TO service_role;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg']::text[]
WHERE id = 'fotos-jogadores';
