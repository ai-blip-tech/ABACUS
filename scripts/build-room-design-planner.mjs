import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {build as buildBrowser} from '../room-design-planner/node_modules/vite/dist/node/index.js';

const workspace = resolve('room-design-planner');
const requireVite = createRequire(import.meta.resolve('../room-design-planner/node_modules/vite/dist/node/index.js'));
const {build: buildConverter} = requireVite('esbuild');

await buildBrowser({configFile: resolve(workspace, 'vite.config.mjs')});

const plannerOutput = resolve('.next/static/room-design-planner');
const caliaEntry = await readFile(resolve(plannerOutput, 'calia-configurator.html'), 'utf8');
const startupScripts = [...new Set(Array.from(caliaEntry.matchAll(/(?:src|href)="\/_next\/static\/room-design-planner\/assets\/([\w.-]+\.js)"/g), match => match[1]))];
assert.ok(startupScripts.some(file => file.startsWith('calia-configurator-')), 'Calia must have its own browser entry');
const startupBytes = (await Promise.all(startupScripts.map(async file => gzipSync(await readFile(resolve(plannerOutput, 'assets', file))).length)))
  .reduce((total, bytes) => total + bytes, 0);
const startupBudget = 768 * 1024;
assert.ok(startupBytes <= startupBudget, `Calia startup JavaScript is ${startupBytes} bytes compressed, above ${startupBudget}`);

await mkdir('.next/room-design-planner-tools', {recursive: true});
await buildConverter({
  entryPoints: [resolve(workspace, 'catalog-model-convert.mjs')],
  outfile: '.next/room-design-planner-tools/catalog-model-convert.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
});

await buildConverter({
  entryPoints: [resolve(workspace, 'import-cabinet-supplier.mjs')],
  outfile: '.next/room-design-planner-tools/import-cabinet-supplier.mjs',
  bundle: true,
  external: ['jszip'],
  platform: 'node',
  format: 'esm',
  target: 'node22',
});
