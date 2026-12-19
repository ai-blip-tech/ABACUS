import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {request as httpRequest} from 'node:http';

const [origin, norrOrigin] = process.argv.slice(2);
assert.ok(origin, 'Pass the candidate site origin');

async function request(path, {norr = false, method = 'GET', body} = {}) {
  const url = new URL(path, norr && norrOrigin ? norrOrigin : origin);
  const headers = body ? {'content-type': 'application/json'} : {};
  const signal = AbortSignal.timeout(25_000);
  // Preserve the production hostname on the isolated HTTP candidate.
  const response = norr && !norrOrigin ? await new Promise((resolve, reject) => {
    const connection = httpRequest(url, {headers: {
      ...headers, host: 'configurator.norrmobler.ru',
      ...(body && {'content-length': Buffer.byteLength(body)}),
    }, method, signal}, incoming => {
      const chunks = [];
      incoming.on('data', chunk => chunks.push(chunk));
      incoming.on('error', reject);
      incoming.on('end', () => resolve(new Response(method === 'HEAD' ? null : Buffer.concat(chunks), {
        status: incoming.statusCode,
      })));
    });
    connection.on('error', reject);
    connection.end(body);
  }) : await fetch(url, {method, signal, headers, body});
  assert.equal(response.status, 200, url.href);
  return response;
}

async function quote(model, articles, options = {}) {
  const lines = articles.map(article => ({article, category: options.category ?? 'Standard'}));
  const response = await request('/api/saloni-configurator/quote', {
    norr: options.norr, method: 'POST',
    body: JSON.stringify({model, lines, nightstands: options.nightstands}),
  });
  assert.equal(response.status, 200, model);
  const result = await response.json();
  assert.ok(Number.isSafeInteger(result.priceInCents) && result.priceInCents > 0, `Missing Saloni price for ${model} / ${articles.join(', ')}`);
  assert.ok(result.rate?.quote?.rublesPerEuro > 0, 'Saloni needs a rate to show the price in rubles');
  return result.priceInCents;
}

const modelQuery = 'type=sofa&model=cubic';
for (const norr of [false, true]) {
  const brand = norr ? 'MEGA' : 'Saloni';
  const page = await (await request(`/catalog/configurator/saloni?${modelQuery}`, {norr})).text();
  assert.ok(page.includes(`title="Конфигуратор мебели ${brand}"`), brand);
  const view = norr ? '/room-design-planner/saloni' : '/room-design-planner/view';
  assert.ok(page.includes(`src="${view}?`), view);
  const planner = await (await request(`${view}?saloni=1&${modelQuery}`, {norr})).text();
  assert.ok(planner.includes(`<title>Конфигуратор мебели ${brand}`), brand);
  assert.match(planner, /data-saloni-configurator="1"/);
  assert.ok(planner.includes(`data-saloni-brand="${brand.toLowerCase()}"`), brand);
  const entry = planner.match(/src="(\/_next\/static\/room-design-planner\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(entry, `Missing ${brand} planner bundle`);
  await request(entry, {norr, method: 'HEAD'});
  await request('/saloni-configurator/models/cubic/1.glb', {norr, method: 'HEAD'});
  const product = await (await request('/catalog/products/saloni/cubic', {norr})).text();
  const modelName = norr ? 'Cube' : 'Cubic';
  assert.match(product, new RegExp(`<h1[^>]*>[^<]*\\b${modelName}\\b`, 'i'));
}

const base = await quote('cubic', ['100000004385']);
const extra = await quote('cubic', ['100000031762']);
const composition = await quote('cubic', ['100000004385', '100000031762']);
assert.equal(composition, base + extra, 'Cubic must price both modules');
assert.equal(await quote('cubic', ['100000004385', '100000031762'], {norr: true}), composition);
assert.ok(await quote('cubic', ['100000004385'], {category: 'Elite'}) > base, 'Cubic fabric category must affect pricing');
await quote('soho-armchair', ['100000005105']);

const alfa = ['100000006576', '100000006560', '100000006560'];
const bed = await quote('alfa-bedstead', alfa);
const nightstand = await quote('tulsa-nightstand', ['100000006531']);
const bedWithNightstand = await quote('alfa-bedstead', alfa, {
  nightstands: [{model: 'tulsa-nightstand', variant: '65-sandstone-sandstone-perla'}],
});
assert.equal(bedWithNightstand, bed + nightstand, 'Alfa must include the selected nightstand');

// Check every newly supported product family before switching the running site.
for (const [model, article] of [
  ['tommy-bench', '100000034366'], ['tommy-bench', '100000039179'],
  ['smurf-pouf', '100000057028'], ['aris-makeup-pouf', '100000062194'],
  ['odin-console-table', '100000006749'], ['gama-bookshelve', '100000037561'],
  ['nova-bookshelf', '100000005635'], ['spider-armchair', '100000005106'],
  ['allegro-coffee-table-set', '100000035661'], ['ludo-side-table', '100000038114'],
]) await quote(model, [article]);
for (const norr of [false, true]) {
  await request('/saloni-configurator/models/accent/tommy-bench-1400.glb', {norr, method:'HEAD'});
  await request('/_next/static/room-design-planner/model-previews/v1/saloni/tommy-bench.webp', {norr, method:'HEAD'});
}

const dining = JSON.parse(await readFile(new URL('../room-design-planner/saloni-dining-tables.json', import.meta.url), 'utf8'));
const pietra = dining.models.find(model => model.id === 'pietra-table');
assert.ok(pietra?.extendable);
const tableQuery = 'type=dining_table&model=pietra-table';
const tablesPath = `/catalog/configurator/saloni?${tableQuery}`;
const tableFile = '/saloni-configurator/models/dining/' + pietra.offers[0].sizes[0].file + '.glb';
const cherryRed = dining.finishes.crs.image;
const modelsToPrice = dining.models.map(model => {
  const offer = model.offers.flatMap(item => item.sizes).find(size => size.article);
  assert.ok(offer?.article, `Missing Saloni price reference for ${model.id}`);
  return [model.id, offer.article];
});
for (const norr of [false, true]) {
  const view = norr ? '/room-design-planner/saloni' : '/room-design-planner/view';
  const page = await (await request(tablesPath, {norr})).text();
  const frameSrc = page.match(/<iframe\b[^>]*\bsrc="([^"]+)"/)?.[1];
  assert.ok(frameSrc, `Missing dining configurator frame for ${view}`);
  const frame = new URL(frameSrc.replaceAll('&amp;', '&'), origin);
  assert.equal(frame.pathname, view);
  for (const [name, value] of new URLSearchParams('saloni=1&' + tableQuery)) {
    assert.equal(frame.searchParams.get(name), value, frame.href);
  }
  await request(tableFile, {norr, method: 'HEAD'});
  await request(cherryRed, {norr, method: 'HEAD'});
}
for (const [model, article] of modelsToPrice) {
  const saloni = await quote(model, [article]);
  assert.equal(await quote(model, [article], {norr: true}), saloni, model);
}

console.log('Saloni and NORR MEGA verified: branding, planner, 3D assets, dining table prices, fabric markup and bedside option.');
