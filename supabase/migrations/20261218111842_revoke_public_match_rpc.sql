REVOKE EXECUTE ON FUNCTION public.salvar_partida_completa(uuid,date,text,jsonb,integer,integer,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_partida_completa(uuid,date,text,jsonb,integer,integer,jsonb) TO authenticated;
