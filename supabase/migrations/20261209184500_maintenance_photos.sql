INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
) VALUES (
  'mantenciones-fotos',
  'mantenciones-fotos',
  FALSE,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE TABLE IF NOT EXISTS public.mantencion_fotos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mantencion_id UUID NOT NULL
    REFERENCES public.mantenciones(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(30) NOT NULL CHECK (
    mime_type IN ('image/jpeg', 'image/png', 'image/webp')
  ),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 8388608),
  oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ocultado_en TIMESTAMPTZ,
  motivo_eliminacion TEXT,
  motivo_modificacion TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT mantencion_fotos_path_matches_parent CHECK (
    storage_path ~ (
      '^' || mantencion_id::TEXT ||
      '/[0-9]{4}-[0-9]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$'
    )
  )
);

CREATE INDEX IF NOT EXISTS mantencion_fotos_mantencion_creado_idx
  ON public.mantencion_fotos (mantencion_id, creado_en)
  WHERE oculto = FALSE;

ALTER TABLE public.mantencion_fotos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mantencion_fotos FROM anon, authenticated;
GRANT SELECT, INSERT ON public.mantencion_fotos TO authenticated;
GRANT UPDATE (oculto, ocultado_en, motivo_eliminacion)
  ON public.mantencion_fotos TO authenticated;

DROP POLICY IF EXISTS mantencion_fotos_authenticated_select
  ON public.mantencion_fotos;
CREATE POLICY mantencion_fotos_authenticated_select
  ON public.mantencion_fotos FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.mantenciones AS maintenance
      WHERE maintenance.id = mantencion_fotos.mantencion_id
        AND maintenance.oculto = FALSE
    )
  );

DROP POLICY IF EXISTS mantencion_fotos_authenticated_insert
  ON public.mantencion_fotos;
CREATE POLICY mantencion_fotos_authenticated_insert
  ON public.mantencion_fotos FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.mantenciones AS maintenance
      WHERE maintenance.id = mantencion_fotos.mantencion_id
        AND maintenance.oculto = FALSE
    )
  );

DROP POLICY IF EXISTS mantencion_fotos_authenticated_update
  ON public.mantencion_fotos;
CREATE POLICY mantencion_fotos_authenticated_update
  ON public.mantencion_fotos FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.mantenciones AS maintenance
      WHERE maintenance.id = mantencion_fotos.mantencion_id
        AND maintenance.oculto = FALSE
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.mantenciones AS maintenance
      WHERE maintenance.id = mantencion_fotos.mantencion_id
        AND maintenance.oculto = FALSE
    )
  );

DROP POLICY IF EXISTS mantenciones_fotos_storage_select
  ON storage.objects;
CREATE POLICY mantenciones_fotos_storage_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'mantenciones-fotos'
    AND EXISTS (
      SELECT 1
      FROM public.mantencion_fotos AS photo
      WHERE photo.storage_path = name
        AND photo.oculto = FALSE
    )
  );

DROP POLICY IF EXISTS mantenciones_fotos_storage_insert
  ON storage.objects;
CREATE POLICY mantenciones_fotos_storage_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'mantenciones-fotos'
    AND EXISTS (
      SELECT 1
      FROM public.mantenciones AS maintenance
      WHERE maintenance.id::TEXT = (storage.foldername(name))[1]
        AND maintenance.oculto = FALSE
    )
  );

DROP POLICY IF EXISTS mantenciones_fotos_storage_delete_orphan
  ON storage.objects;
CREATE POLICY mantenciones_fotos_storage_delete_orphan
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'mantenciones-fotos'
    AND EXISTS (
      SELECT 1
      FROM public.mantenciones AS maintenance
      WHERE maintenance.id::TEXT = (storage.foldername(name))[1]
        AND maintenance.oculto = FALSE
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.mantencion_fotos AS photo
      WHERE photo.storage_path = name
    )
  );

DO $$
DECLARE
  table_name TEXT := 'mantencion_fotos';
BEGIN
  EXECUTE format(
    'DROP TRIGGER IF EXISTS historial_operacional_%I ON public.%I',
    table_name,
    table_name
  );
  EXECUTE format(
    'CREATE TRIGGER historial_operacional_%I AFTER UPDATE ON public.%I '
    'FOR EACH ROW EXECUTE FUNCTION public.registrar_historial_operacional()',
    table_name,
    table_name
  );
END;
$$;
