import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/server.ts'],
  platform: 'node',
  format: 'esm',
  // The shared workspace package ships TypeScript source, so bundle it into the output.
  noExternal: ['@doseberry/shared'],
});
