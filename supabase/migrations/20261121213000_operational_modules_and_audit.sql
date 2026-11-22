CREATE TABLE IF NOT EXISTS public.caja_cuentas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(100) NOT NULL,
  saldo_actual BIGINT NOT NULL DEFAULT 0,
  meta_mensual BIGINT NOT NULL DEFAULT 15000000,
  observaciones TEXT,
  oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ocultado_en TIMESTAMPTZ,
  motivo_eliminacion TEXT,
  motivo_modificacion TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.caja_movimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cuenta_id UUID REFERENCES public.caja_cuentas(id) ON DELETE SET NULL,
  mantencion_id UUID REFERENCES public.mantenciones(id) ON DELETE SET NULL,
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('ingreso', 'egreso', 'ajuste', 'aporte_inicial')),
  origen_tipo VARCHAR(30) NOT NULL DEFAULT 'particular' CHECK (
    origen_tipo IN ('particular', 'subcontrato', 'otro')
  ),
  tipo_documento VARCHAR(30) NOT NULL DEFAULT 'sin_documento' CHECK (
    tipo_documento IN ('factura', 'boleta', 'liquidacion_subcontrato', 'sin_documento')
  ),
  monto BIGINT NOT NULL CHECK (monto >= 0),
  aplica_iva BOOLEAN NOT NULL DEFAULT FALSE,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  observaciones TEXT,
  oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ocultado_en TIMESTAMPTZ,
  motivo_eliminacion TEXT,
  motivo_modificacion TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gastos_empresa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cuenta_id UUID REFERENCES public.caja_cuentas(id) ON DELETE SET NULL,
  categoria VARCHAR(50) NOT NULL DEFAULT 'insumos_repuestos' CHECK (
    categoria IN ('insumos_repuestos', 'combustible_transporte', 'herramientas_compra', 'servicios_basicos', 'otros')
  ),
  tipo_documento VARCHAR(30) NOT NULL DEFAULT 'factura' CHECK (
    tipo_documento IN ('factura', 'boleta', 'sin_documento')
  ),
  monto BIGINT NOT NULL CHECK (monto >= 0),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  observaciones TEXT,
  oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ocultado_en TIMESTAMPTZ,
  motivo_eliminacion TEXT,
  motivo_modificacion TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sueldos_retiros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cuenta_id UUID REFERENCES public.caja_cuentas(id) ON DELETE SET NULL,
  tipo_movimiento VARCHAR(20) NOT NULL DEFAULT 'sueldo' CHECK (
    tipo_movimiento IN ('sueldo', 'retiro')
  ),
  beneficiario VARCHAR(120) NOT NULL DEFAULT 'Dueño / Técnico',
  monto BIGINT NOT NULL CHECK (monto >= 0),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  observaciones TEXT,
  oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ocultado_en TIMESTAMPTZ,
  motivo_eliminacion TEXT,
  motivo_modificacion TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.herramientas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(120) NOT NULL,
  codigo_o_serie VARCHAR(80),
  estado VARCHAR(20) NOT NULL DEFAULT 'disponible' CHECK (
    estado IN ('disponible', 'en_terreno', 'en_reparacion', 'baja')
  ),
  responsable_actual VARCHAR(120),
  fecha_salida DATE,
  fecha_devolucion_estimada DATE,
  fecha_devolucion_real DATE,
  observaciones TEXT,
  oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ocultado_en TIMESTAMPTZ,
  motivo_eliminacion TEXT,
  motivo_modificacion TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.herramientas
  ADD COLUMN IF NOT EXISTS nombre VARCHAR(120),
  ADD COLUMN IF NOT EXISTS codigo_o_serie VARCHAR(80),
  ADD COLUMN IF NOT EXISTS estado VARCHAR(20) NOT NULL DEFAULT 'disponible',
  ADD COLUMN IF NOT EXISTS responsable_actual VARCHAR(120),
  ADD COLUMN IF NOT EXISTS fecha_salida DATE,
  ADD COLUMN IF NOT EXISTS fecha_devolucion_estimada DATE,
  ADD COLUMN IF NOT EXISTS fecha_devolucion_real DATE,
  ADD COLUMN IF NOT EXISTS observaciones TEXT,
  ADD COLUMN IF NOT EXISTS oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ocultado_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS motivo_eliminacion TEXT,
  ADD COLUMN IF NOT EXISTS motivo_modificacion TEXT,
  ADD COLUMN IF NOT EXISTS creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE public.herramientas
SET nombre = COALESCE(nombre, 'Herramienta ' || LEFT(id::TEXT, 8))
WHERE nombre IS NULL;

ALTER TABLE public.herramientas
  ALTER COLUMN nombre SET NOT NULL;

DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.herramientas'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%estado%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.herramientas DROP CONSTRAINT %I',
      constraint_name
    );
  END LOOP;
END;
$$;

UPDATE public.herramientas
SET estado = CASE LOWER(BTRIM(estado))
  WHEN 'en terreno' THEN 'en_terreno'
  WHEN 'disponible' THEN 'disponible'
  WHEN 'en reparación' THEN 'en_reparacion'
  WHEN 'en reparacion' THEN 'en_reparacion'
  WHEN 'baja' THEN 'baja'
  ELSE estado
END;

ALTER TABLE public.herramientas
  ADD CONSTRAINT herramientas_estado_check
  CHECK (estado IN ('disponible', 'en_terreno', 'en_reparacion', 'baja'))
  NOT VALID;

ALTER TABLE public.mantenciones
  ADD COLUMN IF NOT EXISTS oculto BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ocultado_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS motivo_eliminacion TEXT,
  ADD COLUMN IF NOT EXISTS motivo_modificacion TEXT,
  ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS motivo_modificacion TEXT;

ALTER TABLE public.equipos
  ADD COLUMN IF NOT EXISTS motivo_modificacion TEXT;

CREATE TABLE IF NOT EXISTS public.historial_cambios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tabla_afectada VARCHAR(60) NOT NULL,
  registro_id UUID NOT NULL,
  accion VARCHAR(20) NOT NULL CHECK (accion IN ('modificar', 'ocultar')),
  motivo TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS caja_movimientos_cuenta_fecha_idx
  ON public.caja_movimientos (cuenta_id, fecha DESC)
  WHERE oculto = FALSE;
CREATE INDEX IF NOT EXISTS gastos_empresa_fecha_idx
  ON public.gastos_empresa (fecha DESC)
  WHERE oculto = FALSE;
CREATE INDEX IF NOT EXISTS sueldos_retiros_fecha_idx
  ON public.sueldos_retiros (fecha DESC)
  WHERE oculto = FALSE;

CREATE OR REPLACE FUNCTION public.registrar_historial_operacional()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  action_name TEXT;
  action_reason TEXT;
BEGIN
  IF TG_TABLE_NAME IN ('clientes', 'equipos') THEN
    action_name := 'modificar';
    action_reason := NULLIF(BTRIM(NEW.motivo_modificacion), '');
  ELSIF NEW.oculto IS TRUE AND OLD.oculto IS DISTINCT FROM TRUE THEN
    action_name := 'ocultar';
    action_reason := NULLIF(BTRIM(NEW.motivo_eliminacion), '');
  ELSE
    action_name := 'modificar';
    action_reason := NULLIF(BTRIM(NEW.motivo_modificacion), '');
  END IF;

  IF TG_TABLE_NAME = 'caja_cuentas'
    AND (to_jsonb(NEW) - 'saldo_actual' - 'actualizado_en')
      = (to_jsonb(OLD) - 'saldo_actual' - 'actualizado_en') THEN
    RETURN NEW;
  END IF;

  IF action_reason IS NULL THEN
    RAISE EXCEPTION 'Se requiere un motivo para modificar u ocultar este registro.';
  END IF;

  INSERT INTO public.historial_cambios (
    tabla_afectada,
    registro_id,
    accion,
    motivo
  ) VALUES (
    TG_TABLE_NAME,
    NEW.id,
    action_name,
    action_reason
  );

  RETURN NEW;
END;
$$;

DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'mantenciones',
    'clientes',
    'equipos',
    'caja_cuentas',
    'caja_movimientos',
    'gastos_empresa',
    'sueldos_retiros',
    'herramientas'
  ] LOOP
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
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalcular_saldo_cuenta(p_cuenta_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  movement RECORD;
  calculated_balance BIGINT := 0;
BEGIN
  FOR movement IN
    SELECT tipo, monto
    FROM public.caja_movimientos
    WHERE cuenta_id = p_cuenta_id AND oculto = FALSE
    ORDER BY fecha, creado_en, id
  LOOP
    IF movement.tipo = 'ajuste' THEN
      calculated_balance := movement.monto;
    ELSIF movement.tipo IN ('ingreso', 'aporte_inicial') THEN
      calculated_balance := calculated_balance + movement.monto;
    ELSE
      calculated_balance := calculated_balance - movement.monto;
    END IF;
  END LOOP;

  UPDATE public.caja_cuentas
  SET saldo_actual = calculated_balance,
      actualizado_en = NOW()
  WHERE id = p_cuenta_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.sincronizar_saldo_cuenta()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.cuenta_id IS NOT NULL
    AND OLD.cuenta_id IS DISTINCT FROM NEW.cuenta_id THEN
    PERFORM public.recalcular_saldo_cuenta(OLD.cuenta_id);
  END IF;

  IF NEW.cuenta_id IS NOT NULL THEN
    PERFORM public.recalcular_saldo_cuenta(NEW.cuenta_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sincronizar_saldo_cuenta ON public.caja_movimientos;
CREATE TRIGGER sincronizar_saldo_cuenta
AFTER INSERT OR UPDATE ON public.caja_movimientos
FOR EACH ROW EXECUTE FUNCTION public.sincronizar_saldo_cuenta();

CREATE OR REPLACE FUNCTION public.registrar_saldo_inicial_cuenta()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.saldo_actual > 0 THEN
    INSERT INTO public.caja_movimientos (
      cuenta_id,
      tipo,
      monto,
      observaciones
    ) VALUES (
      NEW.id,
      'aporte_inicial',
      NEW.saldo_actual,
      'Saldo inicial de apertura'
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.recalcular_saldo_cuenta(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sincronizar_saldo_cuenta() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_saldo_inicial_cuenta() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS registrar_saldo_inicial_cuenta ON public.caja_cuentas;
CREATE TRIGGER registrar_saldo_inicial_cuenta
AFTER INSERT ON public.caja_cuentas
FOR EACH ROW EXECUTE FUNCTION public.registrar_saldo_inicial_cuenta();

INSERT INTO public.caja_movimientos (cuenta_id, tipo, monto, observaciones)
SELECT account.id, 'aporte_inicial', account.saldo_actual, 'Saldo inicial migrado'
FROM public.caja_cuentas AS account
WHERE account.saldo_actual > 0
  AND NOT EXISTS (
    SELECT 1
    FROM public.caja_movimientos AS movement
    WHERE movement.cuenta_id = account.id
  );

DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'caja_cuentas',
    'caja_movimientos',
    'gastos_empresa',
    'sueldos_retiros',
    'herramientas'
  ] LOOP
    EXECUTE format(
      'ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',
      table_name
    );
    IF NOT EXISTS (
      SELECT 1
      FROM pg_policies AS policy
      WHERE policy.schemaname = 'public'
        AND policy.tablename = table_name
        AND policy.policyname = 'operational_authenticated_access'
    ) THEN
      EXECUTE format(
        'CREATE POLICY operational_authenticated_access ON public.%I '
        'FOR ALL TO authenticated USING (true) WITH CHECK (true)',
        table_name
      );
    END IF;
  END LOOP;

  EXECUTE 'ALTER TABLE public.historial_cambios ENABLE ROW LEVEL SECURITY';
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies AS policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'historial_cambios'
      AND policy.policyname = 'historial_authenticated_read'
  ) THEN
    EXECUTE 'CREATE POLICY historial_authenticated_read '
      'ON public.historial_cambios FOR SELECT TO authenticated USING (true)';
  END IF;
END;
$$;
