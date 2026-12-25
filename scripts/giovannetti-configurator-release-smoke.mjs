import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';

const [candidate] = process.argv.slice(2);
async function check(norr, path, expected, body) {
  const host = norr ? 'configurator.norrmobler.ru' : 'roomdesign.com.ru';
  const url = new URL(path, candidate || 'https://' + host);
  const payload = body && JSON.stringify(body);
  const {status, data} = await new Promise((resolve, reject) => {
    const req = (candidate ? http : https).request(url, {
      headers: {host, ...(body && {'content-type':'application/json','content-length':Buffer.byteLength(payload)})},
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(30000),
    }, res => {
      const chunks = [];
      res.on('error', reject);
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({status: res.statusCode, data: Buffer.concat(chunks)}));
    });
    req.on('error', reject);
    req.end(payload);
  });
  assert.equal(status, expected, host + path + ' returned ' + status);
  return data;
}
const page = '/catalog/configurator/giovannetti';
const frame = '/room-design-planner/giovannetti?type=sofa&model=gio-anfibio-sofa';
const quote = '/api/giovannetti-configurator/quote';
for (const norr of [false,true]) {
  const menu = await check(norr, '/room-design-planner/view?cabinet=dresser', 200);
  assert.equal(menu.includes('data-giovannetti-configurator="1"'), !norr);
}
await check(true, page, 404);
await check(true, frame, 404);
await check(true, '/room-design-planner/view?giovannetti=1', 404);
await check(true, quote, 404, {});
const iframe = (await check(false, page, 200)).toString().match(/<iframe[^>]*src="(\/room-design-planner\/giovannetti\?[^"]+)"/);
assert.ok(iframe, 'Giovannetti frame missing');
const frameUrl = new URL(iframe[1].replaceAll('&amp;', '&'), 'https://roomdesign.com.ru');
assert.equal(frameUrl.searchParams.get('calia'), '1', 'Calia Italia missing from Giovannetti factory picker');
const html = (await check(false, frame, 200)).toString();
const catalog = JSON.parse(html.split('id="giovannetti-catalog">')[1].split('</script>')[0]);
const model = catalog.models.find(m => m.id === 'gio-anfibio-sofa');
const variant = model.variants[0];
const fabric = catalog.fabrics[model.fabricIds[0]];
await check(true, variant.file, 404);
assert.equal((await check(false, variant.file, 200)).toString('ascii',0,4), 'glTF');
await check(false, fabric.samples[0].image, 200);
const result = JSON.parse(await check(false, quote, 200, {
  model:model.id, variant:variant.id, lines:[{
    article:variant.article, fabric:fabric.samples[0].id, category:fabric.priceGroups[0],
  }],
}));
assert.ok(result.priceRubles > 0);
console.log('GIOVANNETTI_ROOM_DESIGN_ONLY=verified');

// Check the installed private bundle and pricing before switching the live process.
for (const [series, count] of Object.entries({bubba:7, dune:5, 'link-1':6, 'link-2':6, 'i-girovaghi':10, multilove:5})) {
  const id = 'gio-' + series + '-sofa';
  const modules = catalog.modules[id];
  assert.ok(modules?.length >= count, 'Incomplete modules for ' + series);
  const product = catalog.models.find(m => m.id === id);
  const group = catalog.fabrics[product.fabricIds[0]];
  const sample = group.samples[0].id;
  const category = group.priceGroups[0];
  const price = async items => JSON.parse(await check(false, quote, 200, {
    model:id, support:product.defaultSupport || product.legs[0]?.id,
    defaultFabric:sample, defaultCategory:category,
    lines:items.map(item => ({article:item.code, fabric:sample, category})),
  })).priceRubles;
  const seat = modules[0];
  const base = await price([seat]);
  assert.ok(base > 0, 'Missing module price for ' + series);
  if (series === 'bubba') {
    const arms = modules.filter(item => item.geometry.id.startsWith('gio-bubba-sofa-13-4-arm-'));
    assert.equal(arms.length, 2);
    for (const additions of [[arms[0]], [arms[1]], arms]) {
      assert.equal(await price([seat, ...additions]), base, 'Unexpected Bubba arm surcharge');
    }
  }
}
assert.ok(catalog.models.some(m => m.id === 'gio-multilove-armchair'));
console.log('GIOVANNETTI_MODULAR_PRICES=verified');
