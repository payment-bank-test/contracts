# contracts

Contrato HTTP de la tienda, escrito **antes** que el código. La API y la web se construyen contra estos archivos: un
cambio de la API empieza aquí.

| Qué                               | Dónde                                                |
| --------------------------------- | ---------------------------------------------------- |
| Especificación OpenAPI 3.0.3      | [`openapi/`](openapi)                                |
| Catálogo de errores               | [`docs/errores.md`](docs/errores.md)                 |
| Documentación interactiva pública | <https://d39bz24p8ynysa.cloudfront.net>              |
| Colección Postman                 | [`postman/collection.json`](postman/collection.json) |

## Flujo de compra

```mermaid
sequenceDiagram
  participant W as Web
  participant P as Pasarela
  participant A as API
  W->>A: GET /products
  W->>P: tokeniza la tarjeta
  W->>A: POST /transactions
  A-->>W: PENDING + número
  W->>A: POST /transactions/{id}/payment
  A->>P: cobro (una sola vez)
  A-->>W: 202
  W->>A: GET /transactions/{id} hasta estado final
```

## Uso local

Requisitos: Node 22+ y pnpm 11.

```sh
pnpm install
pnpm build   # dist/openapi.json, dist/openapi.d.ts (tipos) y el visor en dist/index.html
pnpm mock    # servidor de ejemplo en http://localhost:4010 que valida contra el contrato
```

## Calidad

| Comando         | Qué hace                                                 |
| --------------- | -------------------------------------------------------- |
| `pnpm check`    | Formato, lint del contrato, catálogo de errores y build  |
| `pnpm security` | gitleaks, osv-scanner, semgrep y trivy (necesita Docker) |

Reglas que aplica el lint: toda mutación declara `Idempotency-Key`, todo error es `problem+json`, campos en
`snake_case`, `operationId` en `camelCase` y rutas en minúsculas.

## Publicado

- Documentación: <https://d39bz24p8ynysa.cloudfront.net>
- API: <https://d1yuvdrewdegqi.cloudfront.net/v1>

## Decisiones

Las decisiones de arquitectura, incluidas [contrato primero](https://github.com/payment-bank-test/store-platform/blob/main/docs/adr/0004-contrato-primero.md)
y [todo en TypeScript](https://github.com/payment-bank-test/store-platform/blob/main/docs/adr/0006-todo-en-typescript.md),
están en [`store-platform`](https://github.com/payment-bank-test/store-platform/tree/main/docs/adr).

## Postman

Importar la colección, llenar las variables `payment_api_url` y `payment_public_key` con los valores de prueba de la
pasarela y ejecutarla en orden. Cada paso guarda lo que necesita el siguiente. `pnpm postman` la regenera y CI falla si
queda atrás del contrato.
