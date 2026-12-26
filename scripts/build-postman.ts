// Genera postman/collection.json: el recorrido de compra, con método y ruta tomados del contrato.
//   node scripts/build-postman.ts          la escribe
//   node scripts/build-postman.ts --check  falla si quedó atrás del contrato
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

type Operation = { operationId?: string; summary?: string };
const contract = JSON.parse(readFileSync('dist/openapi.json', 'utf8')) as {
  info: { title: string };
  servers: { url: string }[];
  paths: Record<string, Record<string, Operation>>;
};

type Step = {
  headers?: Record<string, string>;
  body?: unknown;
  /** Guion que corre antes de enviar. */
  before?: string[];
  /** Comprobaciones y variables para los pasos siguientes. */
  after: string[];
};

const status = (code: number) =>
  `pm.test('responde ${code}', () => pm.response.to.have.status(${code}));`;
const newKey = (name: string) =>
  `pm.collectionVariables.set('${name}', pm.variables.replaceIn('{{$guid}}'));`;
const save = (name: string, path: string) =>
  `pm.collectionVariables.set('${name}', pm.response.json().${path});`;
const token = { 'X-Transaction-Token': '{{access_token}}' };
const publicKey = { authorization: 'Bearer {{payment_public_key}}' };

/** Petición a una operación del contrato. */
const call = (operationId: string, name: string, step: Step) => {
  for (const [path, methods] of Object.entries(contract.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (operation.operationId !== operationId) continue;
      const url = path.replace(/\{(\w+)\}/g, '{{$1}}');
      return item(name, method.toUpperCase(), `{{api_url}}${url}`, step);
    }
  }
  throw new Error(`El contrato no tiene la operación ${operationId}`);
};

const item = (name: string, method: string, url: string, step: Step) => ({
  name,
  event: [
    ...(step.before
      ? [{ listen: 'prerequest', script: { type: 'text/javascript', exec: step.before } }]
      : []),
    { listen: 'test', script: { type: 'text/javascript', exec: step.after } },
  ],
  request: {
    method,
    header: Object.entries({
      ...(step.body ? { 'Content-Type': 'application/json' } : {}),
      ...step.headers,
    }).map(([key, value]) => ({ key, value })),
    url,
    ...(step.body ? { body: { mode: 'raw', raw: JSON.stringify(step.body, null, 2) } } : {}),
  },
});

const collection = {
  info: {
    name: contract.info.title,
    description:
      'Ejecutar en orden. Para comprar hay que llenar payment_api_url y payment_public_key con los ' +
      'valores de prueba de la pasarela.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'api_url', value: contract.servers[0]!.url },
    { key: 'payment_api_url', value: '' },
    { key: 'payment_public_key', value: '' },
  ],
  item: [
    {
      name: '1. Catálogo',
      item: [
        call('getHealth', 'Salud', { after: [status(200)] }),
        call('listProducts', 'Productos', {
          after: [
            status(200),
            'const product = pm.response.json().data.find((p) => p.available_units > 0);',
            "pm.test('hay unidades', () => pm.expect(product).to.exist);",
            "pm.collectionVariables.set('product_id', product.id);",
          ],
        }),
        call('getProduct', 'Un producto', { after: [status(200)] }),
        call('getStock', 'Stock', { after: [status(200)] }),
      ],
    },
    {
      name: '2. Compra',
      item: [
        call('createTransaction', 'Crear la compra', {
          headers: { 'Idempotency-Key': '{{create_key}}' },
          before: [newKey('create_key')],
          body: {
            product_id: '{{product_id}}',
            customer: {
              full_name: 'Ana María Rojas',
              email: 'ana@example.com',
              phone: '3001234567',
            },
            delivery: { address_line: 'Calle 45 # 12-30', city: 'Pasto', region: 'Nariño' },
          },
          after: [
            status(201),
            save('transaction_id', 'data.transaction.id'),
            save('customer_id', 'data.transaction.customer_id'),
            save('delivery_id', 'data.transaction.delivery_id'),
            save('access_token', 'data.access_token'),
          ],
        }),
        item('Pasarela: tokenizar tarjeta de prueba', 'POST', '{{payment_api_url}}/tokens/cards', {
          headers: publicKey,
          body: {
            number: '4242424242424242',
            exp_month: '12',
            exp_year: '34',
            cvc: '123',
            card_holder: 'ANA ROJAS',
          },
          after: [status(201), save('card_token', 'data.id')],
        }),
        item(
          'Pasarela: documentos de aceptación',
          'GET',
          '{{payment_api_url}}/merchants/{{payment_public_key}}',
          {
            after: [
              status(200),
              save('acceptance_token', 'data.presigned_acceptance.acceptance_token'),
              save('personal_data_token', 'data.presigned_personal_data_auth.acceptance_token'),
            ],
          },
        ),
        call('payTransaction', 'Pagar', {
          headers: { ...token, 'Idempotency-Key': '{{payment_key}}' },
          before: [newKey('payment_key')],
          body: {
            payment_method: { type: 'CARD', card_token: '{{card_token}}', installments: 1 },
            acceptance_token: '{{acceptance_token}}',
            personal_data_token: '{{personal_data_token}}',
          },
          after: [status(202)],
        }),
        call('getTransaction', 'Estado de la compra', {
          headers: token,
          after: [status(200)],
        }),
      ],
    },
    {
      name: '3. Comprador y entrega',
      item: [
        call('getCustomer', 'Cliente (datos enmascarados)', {
          headers: token,
          after: [status(200)],
        }),
        call('getDelivery', 'Entrega', { headers: token, after: [status(200)] }),
      ],
    },
  ],
};

const file = 'postman/collection.json';
const next = `${JSON.stringify(collection, null, 2)}\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== next) {
    throw new Error('postman/collection.json quedó atrás: ejecutar pnpm postman');
  }
} else {
  mkdirSync('postman', { recursive: true });
  writeFileSync(file, next);
}
