# Sistema de diseño de pantallas

Por qué existe: al revisar el panel (2026-09-04) se notó que la pantalla de Leads no tenía
el mismo ancho que las demás y que hay saltos de maquetación entre pantallas. Este documento
fija el estándar y es copiable sin preguntar.

**Regla de origen: el estándar es la moda estadística de lo que ya existe, no una preferencia.**
Se midió cada pantalla de `src/routes` y `src/client/features`; el valor que más se repite
gana. Se aplica **solo a las pantallas propias** (hoy, `src/client/features/leads/*`). Las
de upstream (`every-app/open-seo`) se dejan como están — ver la sección de desviaciones.

## Medición (evidencia)

### Pantallas del área de proyecto (`_project/p/$projectId/*`)

Es la familia donde vive Leads: mismo layout, mismo sidebar de proyecto. Se cuentan las 12
pantallas de upstream primero (Leads no vota su propio estándar) y se compara Leads al final.

| Pantalla                  | Ancho máximo | Relleno exterior                            | Separación vertical   | Título                   |
| ------------------------- | ------------ | ------------------------------------------- | --------------------- | ------------------------ |
| Dashboard                 | `max-w-5xl`  | `px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8`   | `flex flex-col gap-5` | `text-2xl font-semibold` |
| Keyword Research          | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `flex flex-col gap-5` | `text-2xl font-semibold` |
| Domain Overview           | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Backlinks                 | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Search Performance        | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Brand Lookup              | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Prompt Explorer           | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Rank Tracking (layout)    | `max-w-7xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Site Audit (lanzar)       | `max-w-5xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Site Audit (resultados)   | `max-w-5xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Saved Keywords            | `max-w-6xl`  | igual (+ `overflow-auto`)                   | `space-y-4`           | `text-2xl font-semibold` |
| Lighthouse Issues         | `max-w-5xl`  | `px-4 py-3 md:px-6 md:py-4 pb-24 md:pb-8` ⚠ | `space-y-4`           | `text-2xl font-semibold` |
| **Leads (propia, antes)** | `max-w-5xl`  | igual al estándar                           | `flex flex-col gap-5` | `text-2xl font-semibold` |

Frecuencias sobre las 12 pantallas de upstream:

- **Ancho:** `max-w-7xl` en 7/12 (58%) · `max-w-5xl` en 4/12 · `max-w-6xl` en 1/12 (Saved
  Keywords, único caso, ver desviaciones).
- **Relleno exterior:** `px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8` (el orden de las clases y
  el `overflow-auto` varían, los valores no) en 11/12. Lighthouse Issues es la única
  excepción (`py-3`/`md:py-4`).
- **Separación vertical:** `space-y-4` en 10/12 (83%) · `flex flex-col gap-5` en 2/12
  (Dashboard, Keyword Research).
- **Título:** `text-2xl font-semibold` en 12/12 (100%).
- **Componentes:** desde upstream v0.1.10 no hay daisyUI. Tarjetas, tablas, botones,
  campos, alertas y estados salen de `src/client/components/ui/` y de los envoltorios de
  `src/client/components/` (`CardShell`, `EmptyState`, `DataTableToolbar`). Los colores son
  los tokens del tema (`text-muted-foreground`, `bg-card`, `border-border`, `text-foreground`,
  `text-primary`); los tokens de color de daisyUI ya no existen.
- **Tabla:** `TableCard` + `DataTableToolbar` con el título + la familia `Table`, como
  `AuditHistorySection` (upstream). `Table` ya trae su propio `overflow-x-auto`.
- **Estado vacío:** `EmptyState` con `variant="plain"` dentro de una tarjeta o tabla, y el
  ícono Lucide de la pantalla en `icon`.
- **Estado de error:** `Alert variant="destructive"` con el mensaje en `AlertDescription`.

### Otras familias (medidas, no aplican a Leads)

- **Cuenta (`_app/*`: Settings, Projects, Billing, Support, AI & MCP, Help):** anchos entre
  `max-w-xl` y `max-w-4xl`, sin un valor dominante claro (`max-w-2xl` y `max-w-3xl` empatan,
  3 pantallas cada una). El empate no es al azar: `max-w-3xl` cae siempre en lectura larga
  (AI & MCP, las dos páginas de ayuda), `max-w-2xl` en listado-con-acciones y formularios
  (Projects, Billing, Project Settings). Queda anotado para cuando haga falta una primera
  pantalla propia de tipo "ajustes" fuera del área de proyecto; no se adopta como estándar
  propio hoy porque ninguna pantalla propia vive ahí todavía.
- **Autenticación y standalone** (`_auth.*`, `_authenticated.*`, `forgot-password`,
  `reset-password`, `verify-email`, `accept-invitation`, `auth-error`, `privacidad`,
  `terminos`): tarjeta centrada angosta (`max-w-xs` a `max-w-md`), sin sidebar. Familia
  aparte, no comparable con pantallas de proyecto.
- Las sub-rutas (`rank-tracking/index.tsx`, `rank-tracking/$configId.tsx`,
  `settings/context.tsx`, `settings/integrations.tsx`, `settings/organization.tsx`, etc.) no
  repiten ancho ni relleno: los heredan del layout padre vía `<Outlet />`. No se miden aparte.

## Los dos anchos (área de proyecto, donde vive Leads)

1. **`max-w-7xl` — contenido que se explora y llena el ancho** (tabla con muchas columnas
   y/o su propia barra de filtros o búsqueda). Es la moda del área de proyecto (7/12) y el
   valor por defecto para la próxima pantalla propia de este tipo.
2. **`max-w-5xl` — contenido más ligero** (una tabla corta sin barra de filtros, tarjetas,
   un resultado). Segundo valor más repetido (4/12: Dashboard, Site Audit, Lighthouse
   Issues).

**Leads usa `max-w-5xl`, y se verificó, no se asumió.** Por la letra del criterio de arriba
("listado" cae en "se explora"), el primer intento de esta tarea fue mover Leads a
`max-w-7xl`. Se maquetó una réplica exacta de las clases en ambos anchos y se comparó: a
1280px (`7xl`) las cinco columnas de la tabla (Nombre, Contacto, Origen, Estado, Recibido)
dejan huecos vacíos de varios cientos de píxeles entre sí porque no hay barra de filtros ni
columnas adicionales que reclamen ese espacio; a 1024px (`5xl`) la misma tabla se ve
intencional. Leads no tiene filtros, ni ordenamiento, ni paginación — es más parecida en
densidad a Dashboard/Lighthouse Issues que a Domain/Backlinks/Keyword Research. Se queda en
`max-w-5xl` por eso, no porque ya viniera así.

No hace falta un tercero: ninguna pantalla propia actual necesita algo entre estos dos, y
agregar uno más repite el problema que esto viene a resolver.

### Cómo se resuelve una pantalla en duda

Cuando una pantalla nueva no caiga claramente de un lado, **no se decide a ojo ni se copia
la de al lado**. Se sigue este procedimiento, que es el que resolvió el caso de Leads:

1. **Aplica el criterio primero.** ¿Tiene barra de filtros, búsqueda, ordenamiento o
   paginación? ¿Pasa de seis columnas? Si la respuesta es sí, es `max-w-7xl`. Si es no a
   todo, es `max-w-5xl`. La mayoría de las pantallas se resuelven aquí y no hace falta
   seguir.
2. **Si sigue en duda, se mide, no se opina.** Maqueta una réplica con las clases reales y
   el contenido real —no un ejemplo inventado— y renderízala en los dos anchos, a 1280 y a
   1024 píxeles.
3. **Compara una cosa concreta:** el espacio vacío entre columnas. Si a `7xl` quedan huecos
   de cientos de píxeles porque no hay contenido que reclame ese ancho, la pantalla es
   `5xl`.
4. **Escribe el resultado aquí**, en dos líneas, con la pantalla y el motivo. Así la
   siguiente duda parecida ya viene resuelta.

**Esto no es una puerta de escape.** Solo vale con el paso 2 hecho y anotado. "Se ve mejor
así" no es una razón; "a `7xl` la tabla de cinco columnas deja huecos de 300px" sí lo es,
porque cualquiera puede repetir la comprobación y llegar al mismo sitio.

## Esqueleto canónico de una pantalla

```tsx
<div className="px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
  <div className="mx-auto max-w-7xl space-y-4">
    <div>
      <h1 className="text-2xl font-semibold">Título de la pantalla</h1>
      <p className="text-sm text-muted-foreground">
        Descripción breve, una línea.
      </p>
    </div>

    {/* contenido: tarjetas, tabla, formulario... */}
  </div>
</div>
```

Cambia `max-w-7xl` por `max-w-5xl` cuando el contenido no tiene barra de filtros ni columnas
suficientes para llenar el ancho (así queda Leads: es el contenedor de `LeadsPage.tsx` tal
cual, con `max-w-5xl`). Agrega `overflow-auto` al div exterior si la pantalla puede crecer
más que el viewport y necesita su propio scroll (la mayoría de las pantallas de exploración
lo usa); si no, déjalo fuera, como en Leads.

## Patrón de tabla

```tsx
<TableCard>
  <DataTableToolbar>
    <h2 className="text-sm font-semibold">Título de la sección</h2>
  </DataTableToolbar>
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Columna</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell>Valor</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</TableCard>
```

Los estados de error, carga y vacío van dentro del `TableCard`, debajo del
`DataTableToolbar`, en lugar del `Table`. Un select dentro de una fila usa `Select` con
`items` (para que muestre la etiqueta, no el valor) y `SelectTrigger size="sm"` con ancho
fijo y `aria-label`.

## Patrón de formulario

Formulario corto embebido en una tarjeta (como "Añadir lead"):

```tsx
<CardShell title="Título del formulario">
  <form className="flex flex-wrap items-end gap-3">
    <Field className="sm:w-56">
      <FieldLabel htmlFor={`${id}-campo`}>Campo</FieldLabel>
      <Input id={`${id}-campo`} />
    </Field>
    <Button type="submit" pending={mutacion.isPending}>
      Guardar
    </Button>
  </form>
</CardShell>
```

`id` sale de `useId()`. `Field` ocupa todo el ancho por defecto: el `sm:w-56` deja los campos
en una fila desde `sm`. `Input` y `Button` van en su tamaño por defecto (los dos miden
`h-10`) para que queden alineados. `pending` desactiva el botón y muestra el spinner.

Un formulario que es la pantalla entera (no uno embebido en una tarjeta dentro de una
pantalla más grande) no va en tarjeta: los campos van directo dentro del contenedor
`space-y-4`, como en las pantallas de ajustes de cuenta. Ese caso no existe todavía entre
las pantallas propias; cuando aparezca, usa `max-w-2xl` (ver "Otras familias" arriba).

## Botón que es un enlace

```tsx
<Button
  nativeButton={false}
  render={<Link to="/p/$projectId/leads" params={{ projectId }} />}
>
  Ver leads
</Button>
```

`variant="ghost"` para la acción secundaria.

## Estado vacío

```tsx
<EmptyState
  variant="plain"
  icon={IconoLucide}
  title="Mensaje principal"
  description="Qué hacer para que deje de estar vacío."
/>
```

## Estado de carga

`Skeleton` repetido con `Array.from`, uno por fila o entrada esperada:

```tsx
<div className="space-y-4 px-4 py-4" aria-busy>
  {Array.from({ length: 3 }).map((_, index) => (
    <div key={index} className="space-y-2">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-3 w-72" />
    </div>
  ))}
</div>
```

## Estado de error

```tsx
<Alert variant="destructive">
  <AlertDescription>{mensaje}</AlertDescription>
</Alert>
```

## Desviaciones conocidas de upstream

No se tocan: son archivos de `every-app/open-seo`, y corregirlas serían decenas de parches
que chocan en cada actualización desde upstream. Anotado para contribuirlas al proyecto
original más adelante — es la única forma de que dejen de ser deuda nuestra.

- **Saved Keywords usa `max-w-6xl`**, un valor único que no coincide con ninguno de los dos
  anchos del estándar. Por tipo de contenido (tabla filtrable y paginada) le tocaría
  `max-w-7xl`.
- **Lighthouse Issues usa `px-4 py-3 md:px-6 md:py-4`** en vez del relleno estándar
  (`px-4 py-4 md:px-6 md:py-6`).
- **Dashboard y Keyword Research usan `flex flex-col gap-5`** en vez de `space-y-4`.
- **La familia de cuenta (`_app/*`) no tiene un ancho dominante único** (`max-w-xl` a
  `max-w-4xl` sin mayoría clara). No se homogeniza porque son todas pantallas de upstream.
