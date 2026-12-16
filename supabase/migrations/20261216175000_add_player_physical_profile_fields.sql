ALTER TABLE public.jogadores
  ADD COLUMN IF NOT EXISTS peso_kg numeric(5,2),
  ADD COLUMN IF NOT EXISTS altura_cm numeric(4,1),
  ADD COLUMN IF NOT EXISTS idade smallint,
  ADD COLUMN IF NOT EXISTS time_que_torce text;

ALTER TABLE public.jogadores
  DROP CONSTRAINT IF EXISTS jogadores_peso_kg_check,
  ADD CONSTRAINT jogadores_peso_kg_check CHECK (peso_kg IS NULL OR (peso_kg >= 1 AND peso_kg <= 500)),
  DROP CONSTRAINT IF EXISTS jogadores_altura_cm_check,
  ADD CONSTRAINT jogadores_altura_cm_check CHECK (altura_cm IS NULL OR (altura_cm >= 50 AND altura_cm <= 300)),
  DROP CONSTRAINT IF EXISTS jogadores_idade_check,
  ADD CONSTRAINT jogadores_idade_check CHECK (idade IS NULL OR (idade >= 1 AND idade <= 120)),
  DROP CONSTRAINT IF EXISTS jogadores_time_que_torce_check,
  ADD CONSTRAINT jogadores_time_que_torce_check CHECK (time_que_torce IS NULL OR char_length(time_que_torce) <= 80);

NOTIFY pgrst, 'reload schema';
