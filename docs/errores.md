# Catálogo de errores

Todo error es `application/problem+json` (RFC 9457). **El cliente decide por `code`, no por el texto.** `retryable`
indica si repetir la misma petición más tarde puede funcionar. `type` es `urn:problem:<code en minúsculas con guiones>`.

| `code`                    | HTTP | `retryable` | Cuándo ocurre                                         | Qué hace el cliente                 |
| ------------------------- | ---- | ----------- | ----------------------------------------------------- | ----------------------------------- |
| `INVALID_REQUEST`         | 400  | no          | JSON mal formado, falta una cabecera o un id inválido | Corregir la petición                |
| `UNAUTHORIZED`            | 401  | no          | Falta la cabecera `X-Transaction-Token`               | Enviar el token de la compra        |
| `NOT_FOUND`               | 404  | no          | El recurso no existe o el token no es suyo            | Revisar el identificador            |
| `OUT_OF_STOCK`            | 409  | no          | No quedan unidades al intentar pagar                  | Volver al producto                  |
| `PAYMENT_ALREADY_STARTED` | 409  | no          | El cobro de esa transacción ya se envió               | Consultar la transacción            |
| `IDEMPOTENCY_KEY_REUSED`  | 409  | no          | Misma `Idempotency-Key` con un cuerpo distinto        | Generar una clave nueva             |
| `IDEMPOTENCY_IN_PROGRESS` | 409  | sí          | Otra petición con la misma clave aún se procesa       | Esperar y repetir la misma petición |
| `PAYLOAD_TOO_LARGE`       | 413  | no          | El cuerpo supera el tamaño máximo                     | Enviar un cuerpo más pequeño        |
| `VALIDATION_FAILED`       | 422  | no          | El cuerpo incumple reglas; detalle en `errors[]`      | Mostrar los errores por campo       |
| `RATE_LIMITED`            | 429  | sí          | Demasiadas peticiones                                 | Esperar y reintentar                |
| `INTERNAL_ERROR`          | 500  | no          | Fallo inesperado                                      | Reportar con `request_id`           |

Un cobro rechazado **no es un error HTTP**: la transacción queda `DECLINED` o `ERROR` y se lee en su `status`.
