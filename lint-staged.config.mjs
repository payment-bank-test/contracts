export default {
  '*.{json,yml,yaml,md,mjs,cjs}': ['prettier --write'],
  'openapi/**/*.yaml': () => 'pnpm lint:openapi',
};
