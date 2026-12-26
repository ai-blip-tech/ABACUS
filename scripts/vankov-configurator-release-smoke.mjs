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
const frame = '/room-design-planner/vankov?type=chair&model=vankov-chair-violin';
const page = '/catalog/configurator/vankov';
const preview = '/vankov-configurator/previews/vankov-chair-violin.webp';
const quote = '/api/vankov-configurator/quote';
for (const norr of [false,true]) {
  const menu = await check(norr, '/room-design-planner/view?cabinet=dresser', 200);
  assert.equal(menu.includes('data-vankov-configurator="1"'), norr);
}
await check(false, frame, 404);
await check(false, preview, 404);
await check(false, quote, 404, {});
await check(false, '/room-design-planner/view?vankov=1', 404);
await check(false, page, 404);
assert.ok((await check(true, page, 200)).includes('/room-design-planner/vankov?'));
const html = (await check(true, frame, 200)).toString();
const c = JSON.parse(html.split('id="vankov-catalog">')[1].split('</script>')[0]);
for (const type of ['chair','armchair','sofa','pouf','bed']) assert.ok(c.models.some(m => m.type === type), type);
const m = c.models.find(m => m.id === 'vankov-chair-violin');
const v = m.variants[0], f = c.fabrics[m.fabricIds[0]];
assert.ok((await check(true, preview, 200)).subarray(8,12).equals(Buffer.from('WEBP')));
assert.ok((await check(true, v.file, 200)).subarray(0,4).equals(Buffer.from('glTF')));
await check(false, v.file, 404);
const result = JSON.parse((await check(true, quote, 200, {model:m.id, variant:v.id,
  lines:[{article:v.article, category:f.priceGroups[0], fabric:f.samples[0].id}]})).toString());
assert.ok(Number.isSafeInteger(result.priceRubles) && result.priceRubles > 0);
console.log('VANKOV NORR only, preview, GLB and quote verified', c.models.length);

assert.ok(html.includes('NORR Russia'));
assert.ok(c.models.filter(model => model.type === 'sofa').length >= 15);
for (const id of ['case', 'flip', 'nirvana', 'dao', 'vankov-chair-band-b', 'vankov-chair-compact']) {
  assert.ok(!c.models.some(model => model.id === id), id);
}
assert.equal(c.models.find(model => model.id === 'cloud')?.name, 'LEMME');
assert.ok(!c.modules.cloud.some(module => module.code === '6-1080'));

async function quotePrice(model, article, variant) {
  const fabric = c.fabrics[model.fabricIds[0]];
  const response = await check(true, quote, 200, {
    model: model.id, variant,
    lines: [{article, category: fabric.priceGroups[0], fabric: fabric.samples[0].id}],
  });
  const {priceRubles} = JSON.parse(response);
  assert.ok(Number.isSafeInteger(priceRubles) && priceRubles > 0, model.id + '/' + article);
  return priceRubles;
}

const lemmePouf = c.models.find(model => model.id === 'vankov-pouf-lemme');
assert.equal(lemmePouf?.type, 'pouf');
await quotePrice(lemmePouf, lemmePouf.variants[0].article, lemmePouf.variants[0].id);

for (const [modelId, left, right] of [
  ['cloud', '2.3-L-1440', '2.3-R-1440'],
  ['cloud', '1.1-L-1440', '1.1-R-1440'],
  ['devel', '1.1-L', '1.1-R'],
  ['devel', '2.1-L', '2.1-R'],
]) {
  const model = c.models.find(item => item.id === modelId);
  assert.ok([left, right].every(code => c.modules[modelId].some(module => module.code === code)));
  assert.equal(await quotePrice(model, left), await quotePrice(model, right));
}
for (const id of ['westside', 'plaid', 'arflex', 'fold']) {
  const suffix = id === 'plaid' ? '-black-legs.glb' : '-joint-v4.glb';
  assert.ok(c.modules[id].length >= 3);
  assert.ok(c.modules[id].every(module => module.geometry.file.endsWith(suffix)), id);
}
const bellport = c.models.find(model => model.id === 'bellport');
const right = bellport.variants.find(variant => variant.id === 'bellport-2');
const left = bellport.variants.find(variant => variant.id === 'bellport-2-left');
assert.equal(await quotePrice(bellport, left.article, left.id), await quotePrice(bellport, right.article, right.id));
assert.ok((await check(true, left.file, 200)).subarray(0,4).equals(Buffer.from('glTF')));
await check(false, left.file, 404);
console.log('NORR Russia priced assortment, module pairs and Kane mirror verified');
