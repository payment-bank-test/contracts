// Prepara el visor de documentación (Scalar) dentro de dist/: sin CDN, con la versión fijada por el lockfile.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = join('node_modules', '@scalar', 'api-reference', 'dist', 'browser');
if (!existsSync(join(source, 'standalone.js'))) {
  throw new Error(`No encuentro el bundle de Scalar en ${source}. ¿Corriste pnpm install?`);
}

mkdirSync('dist', { recursive: true });
// El visor carga fragmentos (chunks/) bajo demanda: se copia la carpeta completa.
// Se omiten los mapas de depuración y la variante ESM, que no se usan.
cpSync(source, join('dist', 'scalar'), {
  recursive: true,
  filter: (file) => !file.endsWith('.map') && !file.endsWith('standalone.esm.js'),
});
writeFileSync(
  join('dist', 'index.html'),
  `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API — Tienda de café</title>
  </head>
  <body>
    <script id="api-reference" data-url="./openapi.json" data-configuration='{"withDefaultFonts":false}'></script>
    <script src="./scalar/standalone.js"></script>
  </body>
</html>
`,
);
console.log('Visor listo en dist/index.html');
