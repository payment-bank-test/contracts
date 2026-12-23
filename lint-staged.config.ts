import type { Configuration } from 'lint-staged';

const config: Configuration = {
  '*.{json,yml,yaml,md,ts}': ['prettier --write'],
  'openapi/**/*.yaml': () => 'pnpm lint:openapi',
};

export default config;
