CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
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

CREATE OR REPLACE FUNCTION public.abrir_periodo_financeiro()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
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

CREATE OR REPLACE FUNCTION public.registrar_acesso()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _admin boolean;
  _nome text;
  _email text := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF _uid IS NULL THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    PERFORM pg_advisory_xact_lock(hashtext('racha_primeiro_admin'));
    IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
       AND _email = 'rachadoamanhecer@gmail.com' THEN
      INSERT INTO public.user_roles (user_id, role)
      VALUES (_uid, 'admin')
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  _admin := EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _uid AND role = 'admin'
  );

  _nome := coalesce(
    auth.jwt() -> 'user_metadata' ->> 'full_name',
    auth.jwt() -> 'user_metadata' ->> 'name',
    auth.jwt() ->> 'email',
    ''
  );

  INSERT INTO public.perfis (id, nome, nivel_acesso)
  VALUES (_uid, _nome, CASE WHEN _admin THEN 'admin' ELSE 'visitante' END)
  ON CONFLICT (id) DO UPDATE SET nivel_acesso = excluded.nivel_acesso;

  RETURN _admin;
END;
$function$;

CREATE OR REPLACE FUNCTION public.criar_parcelas_do_jogador()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  INSERT INTO public.pagamentos (jogador_id, ano_referencia, numero_parcela)
  SELECT NEW.id,
         extract(year FROM (now() AT TIME ZONE 'America/Sao_Paulo'))::int,
         n
  FROM generate_series(1, 10) n
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.proteger_exclusao_jogador()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.pagamentos p
    WHERE p.jogador_id = OLD.id AND p.status_pagamento = 'pago'
  ) THEN
    RAISE EXCEPTION 'jogador com pagamentos confirmados' USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.salvar_partida_completa(uuid,date,text,jsonb,integer,integer,jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.salvar_partida_completa(uuid,date,text,jsonb,integer,integer,jsonb) TO authenticated;

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']::text[]
WHERE id = 'fotos-jogadores';
