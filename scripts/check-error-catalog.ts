// Comprueba que el contrato y docs/errores.md hablen de los mismos códigos de error.
//  1) Todo `code: X` de openapi/ debe estar en el catálogo.
//  2) Todo código del catálogo debe aparecer en el contrato (ejemplo o descripción).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const catalog = new Set(
  [...readFileSync('docs/errores.md', 'utf8').matchAll(/^\|\s*`([A-Z][A-Z0-9_]*)`\s*\|/gm)].map(
    (m) => m[1],
  ),
);
const files = walk('openapi').filter((f) => f.endsWith('.yaml'));
const text = files.map((f) => readFileSync(f, 'utf8')).join('\n');
const used = new Set([...text.matchAll(/^\s*code:\s*([A-Z][A-Z0-9_]*)\s*$/gm)].map((m) => m[1]));

const missingInCatalog = [...used].filter((c) => !catalog.has(c));
const missingInContract = [...catalog].filter((c) => !text.includes(c));

if (missingInCatalog.length || missingInContract.length) {
  if (missingInCatalog.length)
    console.error(`Códigos del contrato que faltan en el catálogo: ${missingInCatalog.join(', ')}`);
  if (missingInContract.length)
    console.error(
      `Códigos del catálogo que el contrato no menciona: ${missingInContract.join(', ')}`,
    );
  process.exit(1);
}
console.log(`Catálogo de errores consistente (${catalog.size} códigos).`);
