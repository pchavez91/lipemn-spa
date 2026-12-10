# Lipenm SpA — Sistema de Administración

Aplicación web para centralizar la administración financiera y operativa de **Lipenm SpA**, empresa técnica especializada en la instalación y mantención de calefactores a leña y pellet.

El sistema permite gestionar trabajos en terreno, clientes y equipos, gastos de operación, sueldos y retiros, herramientas asignadas, cuentas y movimientos de caja, con información persistida en Supabase y una interfaz adaptada a escritorio y dispositivos móviles.

## Características principales

### Autenticación y seguridad

- Inicio de sesión con Supabase Auth.
- Protección de rutas mediante `proxy.ts` y el adaptador SSR de Supabase.
- Las rutas protegidas incluyen `/inicio`, `/mantenciones`, `/gastos`, `/sueldo`, `/herramientas` y `/caja`.
- Usuarios sin sesión activa son redirigidos a `/login`.
- Acceso a datos operacionales protegido mediante autenticación y políticas **Row Level Security** en Supabase.

### Dashboard financiero

El panel `/inicio` presenta un resumen mensual basado en la zona horaria de Chile:

- Ingresos de mantenciones.
- Gastos operativos.
- Sueldos y retiros.
- Herramientas actualmente en terreno.
- Indicador de IVA estimado para Chile (**19%**). En la implementación actual el KPI se muestra como “No disponible” hasta completar el registro tributario de ingresos y gastos.
- Gráfico comparativo de los últimos 12 meses con ingresos, gastos y una meta mensual configurable en CLP.

### Mantenciones e instalaciones

El módulo `/mantenciones` administra servicios asociados a un cliente y un equipo:

- Datos del cliente: nombre, RUT, teléfono, correo y dirección.
- Datos del calefactor: tipo leña, pellet u otro, modelo y número de serie.
- Origen y tipo de trabajo, fecha y hora, resultado y observaciones.
- Inducción al cliente y conformidad del trabajo.
- Cálculo automático del monto final aplicando descuentos.
- Relación entre `clientes`, `equipos` y `mantenciones`.
- Selección de múltiples fotografías, vista previa y comparación de tamaños antes de subir.
- Optimización en el navegador para imágenes grandes, con redimensionamiento proporcional y límite de 8 MB por archivo.
- Almacenamiento privado en Supabase Storage y galería en el formulario de edición y al seleccionar una mantención.
- Ocultamiento auditado de fotografías con motivo obligatorio. La firma digital no está implementada.

### Gastos operativos

El módulo `/gastos` registra:

- Categoría del gasto.
- Tipo de documento: factura, boleta o sin documento.
- Monto en CLP y fecha.
- Cuenta de pago asociada.
- Observaciones.

### Sueldos y retiros

El módulo `/sueldo` permite distinguir entre:

- Sueldos.
- Retiros.
- Beneficiario.
- Monto, fecha, cuenta y observaciones.

### Herramientas en terreno

El módulo `/herramientas` mantiene el inventario y seguimiento de herramientas:

- Nombre y código o número de serie.
- Estados disponible, en terreno, en reparación y baja.
- Responsable actual.
- Fechas de salida, devolución estimada y devolución real.
- Observaciones operativas.

### Caja y disponibilidad

El módulo `/caja` administra cuentas y movimientos separados en dos vistas:

- Cuentas: nombre, saldo, meta mensual y observaciones.
- Movimientos: ingreso, egreso, ajuste o aporte inicial.
- Origen particular, subcontrato u otro.
- Tipo de documento e indicación de si aplica IVA.
- Relación opcional con una cuenta y una mantención.
- Recalculación automática del saldo de cada cuenta mediante funciones y triggers de PostgreSQL.

### Auditoría y borrado lógico

- Los registros utilizan `oculto` en lugar de eliminación física.
- Las modificaciones requieren `motivo_modificacion`.
- Eliminaciones de registros con 3 o más días de antigüedad requieren `motivo_eliminacion`.
- Los registros menores de 3 días pueden ocultarse sin motivo, aplicándose un motivo predeterminado.
- Las operaciones de modificación y ocultamiento generan entradas en `historial_cambios`.
- La bitácora registra tabla afectada, identificador, acción, motivo y fecha.

### Diseño responsive

La interfaz utiliza una hoja de estilos adaptativa con tablas, formularios y navegación optimizados para escritorio y dispositivos móviles.

## Capturas de pantalla

### Acceso al sistema

![Inicio de sesión de Lipenm SpA](./screenshot/Captura%20de%20pantalla%202026-12-09%20194657.png)

### Dashboard financiero

Vista del resumen financiero mensual en `/inicio`.

![Dashboard financiero con indicadores y meta mensual](./screenshot/Captura%20de%20pantalla%202026-12-09%20194721.png)

### Mantenciones

Listado de servicios y formulario para registrar los datos del cliente y su equipo en `/mantenciones`.

![Listado de mantenciones](./screenshot/Captura%20de%20pantalla%202026-12-09%20194749.png)

![Formulario de registro de una mantención](./screenshot/Captura%20de%20pantalla%202026-12-09%20194818.png)

### Gastos y caja

Formularios para registrar gastos operativos y movimientos de caja.

![Formulario de registro de gastos](./screenshot/Captura%20de%20pantalla%202026-12-09%20194836.png)

![Formulario de registro de un movimiento de caja](./screenshot/Captura%20de%20pantalla%202026-12-09%20205643.png)

## Stack tecnológico

### Aplicación

- Next.js `16.4.6`
- React `19.3.1`
- React DOM `19.3.1`
- TypeScript `7.0.2`
- Supabase JavaScript `2.119.1`
- Supabase SSR `0.12.7`
- JavaScript/TypeScript ejecutándose en Server Components, Server Actions y componentes cliente
- CSS personalizado

### Tipos de desarrollo

- `@types/node` `26.6.6`
- `@types/react` `19.3.0`
- `@types/react-dom` `19.3.0`

### Servicios

- Supabase: autenticación, PostgreSQL y políticas RLS.
- Vercel: plataforma prevista para el despliegue de la aplicación Next.js.

## Requisitos previos

- Node.js `20.9.0` o superior.
- npm.
- Un proyecto de Supabase con las tablas y migraciones configuradas.
- Variables de entorno públicas habilitadas para el cliente.

## Variables de entorno

Crea un archivo `.env.local` en la raíz del proyecto. Usa únicamente las claves siguientes y reemplaza sus valores por los de tu proyecto:

```env
NEXT_PUBLIC_SUPABASE_URL=<URL_DEL_PROYECTO_SUPABASE>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<CLAVE_PUBLICABLE_SUPABASE>
```

No se deben publicar claves privadas de Supabase ni credenciales de usuarios. El archivo `.env.example` del repositorio contiene los nombres de las variables sin valores reales.

## Instalación y ejecución local

```bash
npm install
npm run dev
```

La aplicación estará disponible normalmente en `http://localhost:3000`.

Para generar y ejecutar una compilación de producción:

```bash
npm run build
npm run start
```

Antes de utilizar los módulos, aplica las migraciones de Supabase en orden:

- `supabase/migrations/20261121213000_operational_modules_and_audit.sql`
- `supabase/migrations/20261209184500_maintenance_photos.sql`

## Esquema principal de Supabase

La migración define y amplía las siguientes entidades:

- `clientes`
- `equipos`
- `mantenciones`
- `gastos_empresa`
- `sueldos_retiros`
- `herramientas`
- `caja_cuentas`
- `caja_movimientos`
- `historial_cambios`
- `mantencion_fotos`

Campos comunes de auditoría:

- `oculto`
- `ocultado_en`
- `motivo_modificacion`
- `motivo_eliminacion`
- `creado_en`
- `actualizado_en`

La migración también incorpora índices de consulta, funciones PostgreSQL para recalcular saldos, triggers de auditoría y sincronización de caja, y políticas RLS para usuarios autenticados.

## Estructura del proyecto

```text
Sistema-administracion/
├── app/
│   ├── inicio/                 # Dashboard y gráfico financiero
│   ├── login/                  # Inicio de sesión
│   ├── mantenciones/           # Listado de mantenciones e instalaciones
│   ├── gastos/                 # Gastos operativos
│   ├── sueldo/                 # Sueldos y retiros
│   ├── herramientas/           # Inventario y asignaciones
│   ├── caja/                   # Cuentas y movimientos de caja
│   ├── [module]/               # Alta y modificación dinámica
│   ├── components/             # Navegación, formularios y galería de fotos
│   ├── lib/                    # Acciones y acceso a los módulos
│   ├── layout.tsx
│   ├── page.tsx                # Redirección a /inicio
│   └── globals.css
├── public/
│   └── logo-lipenm.png
├── supabase/
│   └── migrations/
│       ├── 20261121213000_operational_modules_and_audit.sql
│       └── 20261209184500_maintenance_photos.sql
├── utils/
│   ├── images/
│   │   └── compress-image.ts
│   └── supabase/
│       ├── auth.ts
│       ├── client.ts
│       ├── config.ts
│       ├── middleware.ts
│       └── server.ts
├── proxy.ts                    # Protección de rutas
├── .env.example
├── package.json
└── package-lock.json
```

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta el entorno de desarrollo. |
| `npm run build` | Genera la compilación de producción. |
| `npm run start` | Ejecuta la aplicación compilada. |

## Despliegue en Vercel

1. Importa el repositorio en Vercel.
2. Configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en Environment Variables.
3. Selecciona la rama que deseas desplegar.
4. Usa los comandos estándar de Next.js definidos en `package.json`.
5. Aplica las migraciones de Supabase antes de utilizar los módulos operativos.
