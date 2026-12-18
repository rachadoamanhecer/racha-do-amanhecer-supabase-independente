DROP POLICY IF EXISTS "Admin insere pagamentos" ON public.pagamentos;
CREATE POLICY "Admin insere pagamentos" ON public.pagamentos
FOR INSERT TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.abrir_periodo_financeiro()
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  _ano integer := extract(year FROM (now() AT TIME ZONE 'America/Sao_Paulo'))::int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN _ano;
  END IF;

  INSERT INTO public.pagamentos (jogador_id, ano_referencia, numero_parcela)
  SELECT j.id, _ano, n
  FROM public.jogadores j
  CROSS JOIN generate_series(1, 10) n
  WHERE NOT EXISTS (
    SELECT 1 FROM public.pagamentos p
    WHERE p.jogador_id = j.id
      AND p.ano_referencia = _ano
      AND p.numero_parcela = n
  )
  ON CONFLICT DO NOTHING;

  RETURN _ano;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.abrir_periodo_financeiro() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.abrir_periodo_financeiro() TO authenticated, service_role;
