# Actualizar desde upstream

**Congelado desde el 2026-11-30 (v0.1.32) hasta el paso 10 del plan de migración.** Hasta
entonces no se trae nada de upstream, ni siquiera un arreglo suelto.

Solo por etiqueta, nunca `upstream/main`.

1. `git fetch upstream --tags && git tag --sort=-v:refname | head -3`
2. Leer las notas de la versión: `gh release view <etiqueta> --repo every-app/open-seo`
3. Ensayo sin tocar nada:
   `git merge-tree --write-tree --name-only HEAD <etiqueta>`
   Lista cada conflicto con su tipo (contenido, add/add, modify/delete, renombrado). La forma
   antigua de `merge-tree` no ve los modify/delete ni los directorios renombrados.
4. Clasificar los conflictos:
   - En un archivo de `parches-upstream.md`: esperado; se reaplica el parche.
   - Por un renombrado o un borrado de upstream (rutas, carpetas de `drizzle/`): esperado; se
     mueve lo nuestro a la estructura nueva.
   - Migraciones y `routeTree.gen.ts`: no se resuelven a mano, se regeneran.
   - Cualquier otro: es un archivo de upstream que tocamos sin anotarlo. Primero se anota (o se
     mueve el cambio a un archivo nuestro) y después se sigue.
5. Merge en una rama propia, con los conflictos tomados de upstream tal cual. Después, un
   commit por grupo de parches reaplicados. La lista de lo nuestro sale de
   `git diff --name-status <base anterior> main`, no solo de `parches-upstream.md`.
6. Migraciones propias: se borran y se regeneran detrás de las de upstream con
   `pnpm db:generate`. El SQL nuevo debe ser idéntico al anterior.
7. `pnpm install --frozen-lockfile && pnpm test && pnpm build`, lint y formato a cero.
8. Desplegar a staging y pasar la puerta de la última fase completada.
9. Actualizar «Etiqueta base» en `docs/nes/README.md`.
