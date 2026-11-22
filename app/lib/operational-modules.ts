export type OperationalModule =
  | "mantenciones"
  | "gastos"
  | "sueldo"
  | "herramientas"
  | "caja";

export type CashEntity = "cuenta" | "movimiento";
export type OperationalEntity = CashEntity | null;
export type RecordValue = string | number | boolean | null;
export type OperationalRecord = Record<string, unknown> & { id: string };

export type SelectOption = {
  label: string;
  value: string;
};

export type FormField = {
  name: string;
  label: string;
  kind: "text" | "number" | "date" | "select" | "textarea" | "checkbox";
  placeholder: string;
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
  defaultValue?: string;
  options?: readonly SelectOption[];
  optionSource?: "accounts" | "maintenance";
};

export type TableColumn = {
  key: string;
  label: string;
};

export const moduleLabels: Record<OperationalModule, string> = {
  mantenciones: "Mantenciones",
  gastos: "Gastos",
  sueldo: "Sueldos y retiros",
  herramientas: "Herramientas",
  caja: "Caja y movimientos",
};

export const moduleDescriptions: Record<OperationalModule, string> = {
  mantenciones: "Registros de servicios, equipos y clientes.",
  gastos: "Gastos de operación y sus documentos.",
  sueldo: "Sueldos y retiros registrados para el equipo.",
  herramientas: "Inventario, asignaciones y devoluciones.",
  caja: "Cuentas, saldos y movimientos de caja.",
};

export const maintenanceDateColumns = [
  "fecha_servico",
  "fecha_servicio",
  "fecha",
  "creado_en",
  "created_at",
] as const;

export function isMissingMaintenanceDateColumn(error: {
  code?: string;
  message: string;
}) {
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .+ does not exist/i.test(error.message)
  );
}

const moduleTables: Record<Exclude<OperationalModule, "caja">, string> = {
  mantenciones: "mantenciones",
  gastos: "gastos_empresa",
  sueldo: "sueldos_retiros",
  herramientas: "herramientas",
};

export function getOperationalTable(
  module: OperationalModule,
  entity: OperationalEntity = null,
) {
  if (module === "caja") {
    return entity === "cuenta" ? "caja_cuentas" : "caja_movimientos";
  }
  return moduleTables[module];
}

export function getOperationalOrderColumn(
  module: OperationalModule,
  entity: OperationalEntity = null,
) {
  if (module === "caja") {
    return entity === "cuenta" ? "nombre" : "fecha";
  }
  if (module === "mantenciones") {
    return "fecha_servico";
  }
  if (module === "herramientas") {
    return "creado_en";
  }
  return "fecha";
}

const categoryOptions: SelectOption[] = [
  { value: "insumos_repuestos", label: "Insumos y repuestos" },
  { value: "combustible_transporte", label: "Combustible y transporte" },
  { value: "herramientas_compra", label: "Compra de herramientas" },
  { value: "servicios_basicos", label: "Servicios básicos" },
  { value: "otros", label: "Otros" },
];

const documentOptions: SelectOption[] = [
  { value: "factura", label: "Factura" },
  { value: "boleta", label: "Boleta" },
  { value: "sin_documento", label: "Sin documento" },
];

const cashDocumentOptions: SelectOption[] = [
  ...documentOptions.slice(0, 2),
  { value: "liquidacion_subcontrato", label: "Liquidación de subcontrato" },
  documentOptions[2],
];

const toolStateOptions: SelectOption[] = [
  { value: "disponible", label: "Disponible" },
  { value: "en_terreno", label: "En terreno" },
  { value: "en_reparacion", label: "En reparación" },
  { value: "baja", label: "De baja" },
];

export function getFormFields(
  module: OperationalModule,
  entity: OperationalEntity,
  editing: boolean,
): FormField[] {
  if (module === "gastos") {
    return [
      {
        name: "categoria",
        label: "Categoría",
        kind: "select",
        placeholder: "Selecciona la categoría del gasto",
        required: true,
        options: categoryOptions,
        defaultValue: "insumos_repuestos",
      },
      {
        name: "tipo_documento",
        label: "Documento",
        kind: "select",
        placeholder: "Selecciona el documento",
        required: true,
        options: documentOptions,
        defaultValue: "factura",
      },
      {
        name: "monto",
        label: "Monto (CLP)",
        kind: "number",
        placeholder: "Ej: 25000",
        required: true,
        min: 0,
        step: 1,
      },
      {
        name: "fecha",
        label: "Fecha del gasto",
        kind: "date",
        placeholder: "Selecciona la fecha del gasto",
        required: true,
      },
      {
        name: "cuenta_id",
        label: "Cuenta de pago",
        kind: "select",
        placeholder: "Selecciona la cuenta (opcional)",
        optionSource: "accounts",
      },
      {
        name: "observaciones",
        label: "Observaciones",
        kind: "textarea",
        placeholder: "Describe el gasto o agrega un detalle útil",
        maxLength: 3000,
      },
    ];
  }

  if (module === "sueldo") {
    return [
      {
        name: "tipo_movimiento",
        label: "Tipo de movimiento",
        kind: "select",
        placeholder: "Selecciona sueldo o retiro",
        required: true,
        options: [
          { value: "sueldo", label: "Sueldo" },
          { value: "retiro", label: "Retiro" },
        ],
        defaultValue: "sueldo",
      },
      {
        name: "beneficiario",
        label: "Beneficiario",
        kind: "text",
        placeholder: "Ej: Nombre de la persona",
        required: true,
        maxLength: 120,
        defaultValue: "Dueño / Técnico",
      },
      {
        name: "monto",
        label: "Monto (CLP)",
        kind: "number",
        placeholder: "Ej: 450000",
        required: true,
        min: 0,
        step: 1,
      },
      {
        name: "fecha",
        label: "Fecha",
        kind: "date",
        placeholder: "Selecciona la fecha del movimiento",
        required: true,
      },
      {
        name: "cuenta_id",
        label: "Cuenta de pago",
        kind: "select",
        placeholder: "Selecciona la cuenta (opcional)",
        optionSource: "accounts",
      },
      {
        name: "observaciones",
        label: "Observaciones",
        kind: "textarea",
        placeholder: "Agrega un detalle del sueldo o retiro",
        maxLength: 3000,
      },
    ];
  }

  if (module === "herramientas") {
    return [
      {
        name: "nombre",
        label: "Herramienta",
        kind: "text",
        placeholder: "Ej: Taladro percutor",
        required: true,
        maxLength: 120,
      },
      {
        name: "codigo_o_serie",
        label: "Código o número de serie",
        kind: "text",
        placeholder: "Ingresa el código o serie del equipo",
        maxLength: 80,
      },
      {
        name: "estado",
        label: "Estado",
        kind: "select",
        placeholder: "Selecciona el estado de la herramienta",
        required: true,
        options: toolStateOptions,
        defaultValue: "disponible",
      },
      {
        name: "responsable_actual",
        label: "Responsable actual",
        kind: "text",
        placeholder: "Nombre de quien tiene la herramienta",
        maxLength: 120,
      },
      {
        name: "fecha_salida",
        label: "Fecha de salida",
        kind: "date",
        placeholder: "Selecciona la fecha de salida",
      },
      {
        name: "fecha_devolucion_estimada",
        label: "Devolución estimada",
        kind: "date",
        placeholder: "Selecciona la fecha estimada de devolución",
      },
      {
        name: "fecha_devolucion_real",
        label: "Devolución real",
        kind: "date",
        placeholder: "Selecciona la fecha real de devolución",
      },
      {
        name: "observaciones",
        label: "Observaciones",
        kind: "textarea",
        placeholder: "Anota el estado, accesorios o detalles de la herramienta",
        maxLength: 3000,
      },
    ];
  }

  if (module === "caja" && entity === "cuenta") {
    const fields: FormField[] = [
      {
        name: "nombre",
        label: "Nombre de la cuenta",
        kind: "text",
        placeholder: "Ej: Cuenta corriente empresa",
        required: true,
        maxLength: 100,
      },
      {
        name: "saldo_actual",
        label: "Saldo inicial (CLP)",
        kind: "number",
        placeholder: "Ej: 0",
        min: 0,
        step: 1,
        defaultValue: "0",
      },
      {
        name: "meta_mensual",
        label: "Meta mensual (CLP)",
        kind: "number",
        placeholder: "Ej: 15000000",
        required: true,
        min: 0,
        step: 1,
        defaultValue: "15000000",
      },
      {
        name: "observaciones",
        label: "Observaciones",
        kind: "textarea",
        placeholder: "Describe el uso de esta cuenta",
        maxLength: 3000,
      },
    ];
    return editing ? fields.filter((field) => field.name !== "saldo_actual") : fields;
  }

  if (module === "caja" && entity === "movimiento") {
    return [
      {
        name: "tipo",
        label: "Tipo de movimiento",
        kind: "select",
        placeholder: "Selecciona el tipo de movimiento",
        required: true,
        options: [
          { value: "ingreso", label: "Ingreso" },
          { value: "egreso", label: "Egreso" },
          { value: "ajuste", label: "Ajuste de saldo" },
          { value: "aporte_inicial", label: "Aporte inicial" },
        ],
      },
      {
        name: "origen_tipo",
        label: "Origen",
        kind: "select",
        placeholder: "Selecciona el origen",
        required: true,
        options: [
          { value: "particular", label: "Particular" },
          { value: "subcontrato", label: "Subcontrato" },
          { value: "otro", label: "Otro" },
        ],
        defaultValue: "particular",
      },
      {
        name: "tipo_documento",
        label: "Documento",
        kind: "select",
        placeholder: "Selecciona el tipo de documento",
        required: true,
        options: cashDocumentOptions,
        defaultValue: "sin_documento",
      },
      {
        name: "monto",
        label: "Monto (CLP)",
        kind: "number",
        placeholder: "Ingresa el monto del movimiento",
        required: true,
        min: 0,
        step: 1,
      },
      {
        name: "fecha",
        label: "Fecha",
        kind: "date",
        placeholder: "Selecciona la fecha del movimiento",
        required: true,
      },
      {
        name: "cuenta_id",
        label: "Cuenta",
        kind: "select",
        placeholder: "Selecciona la cuenta (opcional)",
        optionSource: "accounts",
      },
      {
        name: "mantencion_id",
        label: "Mantención relacionada",
        kind: "select",
        placeholder: "Selecciona una mantención (opcional)",
        optionSource: "maintenance",
      },
      {
        name: "aplica_iva",
        label: "El movimiento aplica IVA",
        kind: "checkbox",
        placeholder: "Marca esta opción si corresponde",
      },
      {
        name: "observaciones",
        label: "Observaciones",
        kind: "textarea",
        placeholder: "Describe el motivo o detalle del movimiento",
        maxLength: 3000,
      },
    ];
  }

  return [];
}

export function getTableColumns(
  module: OperationalModule,
  entity: OperationalEntity = null,
): TableColumn[] {
  if (module === "mantenciones") {
    return [
      { key: "fecha_servico", label: "Fecha" },
      { key: "cliente_nombre", label: "Cliente" },
      { key: "tipo_trabajo", label: "Trabajo" },
      { key: "equipo_modelo", label: "Equipo" },
      { key: "monto_final", label: "Total" },
    ];
  }
  if (module === "gastos") {
    return [
      { key: "fecha", label: "Fecha" },
      { key: "categoria", label: "Categoría" },
      { key: "tipo_documento", label: "Documento" },
      { key: "monto", label: "Monto" },
      { key: "observaciones", label: "Observaciones" },
    ];
  }
  if (module === "sueldo") {
    return [
      { key: "fecha", label: "Fecha" },
      { key: "tipo_movimiento", label: "Tipo" },
      { key: "beneficiario", label: "Beneficiario" },
      { key: "monto", label: "Monto" },
      { key: "observaciones", label: "Observaciones" },
    ];
  }
  if (module === "herramientas") {
    return [
      { key: "nombre", label: "Herramienta" },
      { key: "codigo_o_serie", label: "Código / serie" },
      { key: "estado", label: "Estado" },
      { key: "responsable_actual", label: "Responsable" },
      { key: "fecha_devolucion_estimada", label: "Devolución estimada" },
    ];
  }
  if (entity === "cuenta") {
    return [
      { key: "nombre", label: "Cuenta" },
      { key: "saldo_actual", label: "Saldo actual" },
      { key: "meta_mensual", label: "Meta mensual" },
      { key: "observaciones", label: "Observaciones" },
    ];
  }
  return [
    { key: "fecha", label: "Fecha" },
    { key: "tipo", label: "Tipo" },
    { key: "tipo_documento", label: "Documento" },
    { key: "cuenta_nombre", label: "Cuenta" },
    { key: "monto", label: "Monto" },
    { key: "aplica_iva", label: "Aplica IVA" },
    { key: "observaciones", label: "Observaciones" },
  ];
}
