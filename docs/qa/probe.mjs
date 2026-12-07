import { createServer } from 'vite';
const server = await createServer({ configFile: false, root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const foods = await server.ssrLoadModule('/src/data/foods.ts');
  const i18n = await server.ssrLoadModule('/src/i18n/index.ts');
  const fmt = await server.ssrLoadModule('/src/format.ts');
  console.log('foods:', foods.CURATED_FOODS.length, 'keys:', i18n.ALL_KEYS.length, 'fmt(1234.5):', fmt.fmt(1234.5));
} catch (e) { console.error('ERR', e.message); }
await server.close();
