import assert from 'node:assert/strict';

const [base, norrBase] = process.argv.slice(2);
assert.ok(base, 'Supply the candidate or Room Design URL');
const caliaPath = '/catalog/configurator/calia-italia?model=fox-trot-relax';
const quotePath = '/api/calia-configurator/selection/fox-trot-relax?configuration=corner-right&category=TA';
const tablePath = '/catalog/configurator/dining_table';
const factoryPath = '/catalog/configurator';

async function request(origin, path, {host, status = 200, method = 'GET'} = {}) {
  const response = await fetch(new URL(path, origin), {
    headers: host ? {host} : undefined,
    method,
    signal: AbortSignal.timeout(25000),
  });
  assert.equal(response.status, status, `${host ?? origin}${path}`);
  return response;
}

const catalog = await (await request(base, factoryPath)).text();
assert.match(catalog, /Calia Italia/);
assert.match(catalog, /NORR Møbler/);
const caliaPage = await (await request(base, caliaPath)).text();
assert.match(caliaPage, /view\?calia=1/);
assert.match(caliaPage, /model=fox-trot-relax/);
const norrPageInRoomDesign = await (await request(base, tablePath)).text();
assert.match(norrPageInRoomDesign, /calia=1/);
await request(base, '/room-design-planner/view?calia=1&type=sofa&model=fox-trot-relax');
await request(base, '/calia-configurator/assets/sofas/fox-trot-relax-230.3ds', {method:'HEAD'});
const {price} = await (await request(base, quotePath)).json();
assert.ok(Number.isSafeInteger(price) && price > 0, 'Foxtrot Relax has a calculated price');

const norrOrigin = norrBase ?? base;
const norrOptions = norrBase ? undefined : {host:'configurator.norrmobler.ru'};
const norrCatalog = await (await request(norrOrigin, factoryPath, norrOptions)).text();
assert.match(norrCatalog, /NORR Møbler/);
assert.doesNotMatch(norrCatalog, /Calia Italia/);
const norrPage = await (await request(norrOrigin, tablePath, norrOptions)).text();
assert.doesNotMatch(norrPage, /calia=1/);
for (const path of [caliaPath, '/catalog/brands/calia-italia', quotePath, '/room-design-planner/view?calia=1']) {
  await request(norrOrigin, path, {...norrOptions,status:404});
}

for (const [origin, options] of [[base, undefined], [norrOrigin, norrOptions]]) {
  const workspace = await (await request(origin, '/in-my-room/index.html', options)).text();
  assert.match(workspace, /id="roomPanel"/);
  assert.match(workspace, /id="renderHistory"/);
  await request(origin, '/in-my-room/room.mjs', options);
  await request(origin, '/in-my-room/assets/room-demo-scene-1.jpg', {...options,method:'HEAD'});
  await request(origin, '/api/generate', {...options,method:'POST',status:401});
}

console.log('Calia configurator, private quote, NORR host restrictions and In My Room verified.');
