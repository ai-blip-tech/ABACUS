import assert from 'node:assert/strict';
import {request as httpRequest} from 'node:http';
import {caliaFirstPreviewGeometryUrl} from '../lib/calia-preview-geometry.mjs';

const [base, norrBase] = process.argv.slice(2);
assert.ok(base, 'Supply the candidate or Room Design URL');
const caliaPath = '/catalog/configurator/calia-italia?model=fox-trot-relax';
const quotePath = '/api/calia-configurator/selection/fox-trot-relax?configuration=corner-right&category=TA';
const tablePath = '/catalog/configurator/dining_table';
const factoryPath = '/catalog/configurator';

async function request(origin, path, {host, status = 200, method = 'GET'} = {}) {
  const url = new URL(path, origin);
  const signal = AbortSignal.timeout(25000);
  // fetch replaces the Host header with the URL hostname. The isolated
  // candidate needs a real Host header to exercise the same policy as nginx.
  const response = host ? await new Promise((resolve, reject) => {
    const connection = httpRequest(url, {headers:{host},method,signal}, incoming => {
      const chunks = [];
      incoming.on('data', chunk => chunks.push(chunk));
      incoming.on('error', reject);
      incoming.on('end', () => resolve(new Response(Buffer.concat(chunks), {status:incoming.statusCode})));
    });
    connection.on('error', reject);
    connection.end();
  }) : await fetch(url, {method,signal});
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
await Promise.all(['art-nouveau', 'matheola', 'romeo-relax'].map(async model => {
  const frame = await (await request(base, `/room-design-planner/view?calia=1&type=sofa&model=${model}`)).text();
  const preview = caliaFirstPreviewGeometryUrl(model);
  assert.ok(preview && frame.includes(preview), `${model} should preload its preview GLB`);
  assert.match(frame, /data-calia-preview3d="1"/);
  const geometry = Buffer.from(await (await request(base, preview)).arrayBuffer());
  assert.ok(geometry.length >= 12 && geometry.length <= 128 * 1024, `${model} preview must stay under 128 KiB`);
  assert.equal(geometry.toString('ascii', 0, 4), 'glTF');
  assert.equal(geometry.readUInt32LE(8), geometry.length);
}));
const {price} = await (await request(base, quotePath)).json();
assert.ok(Number.isSafeInteger(price) && price > 0, 'Foxtrot Relax has a calculated price');

const norrOrigin = norrBase ?? base;
const norrOptions = norrBase ? undefined : {host:'configurator.norrmobler.ru'};
if (norrBase) {
  const norrLandingPage = await (await request(norrOrigin, '/')).text();
  assert.ok(!norrLandingPage.includes('calia=1'), 'NORR entry must omit Calia Italia');
  assert.match(norrLandingPage, /view\?cabinet=/);
} else {
  const norrCatalog = await (await request(norrOrigin, factoryPath, norrOptions)).text();
  assert.match(norrCatalog, /NORR Møbler/);
  assert.ok(!norrCatalog.includes('Calia Italia'), 'NORR entry must omit Calia Italia');
}
const norrPage = await (await request(norrOrigin, tablePath, norrOptions)).text();
assert.ok(!norrPage.includes('calia=1'), 'NORR product iframe must omit Calia Italia');
for (const path of [caliaPath, '/catalog/brands/calia-italia', quotePath, '/room-design-planner/view?calia=1']) {
  await request(norrOrigin, path, {...norrOptions,status:404});
}

const proposalPath = '/room-design-planner/view?cabinet=dresser&proposal=1';
const roomDesignProposal = await (await request(base, proposalPath)).text();
assert.match(roomDesignProposal, /<html data-proposal-template="room-design"/);
const norrProposal = await (await request(norrOrigin, proposalPath, norrOptions)).text();
assert.doesNotMatch(norrProposal, /data-proposal-template="room-design"/);

const workspace = await (await request(base, '/in-my-room/index.html')).text();
assert.match(workspace, /id="roomPanel"/);
assert.match(workspace, /id="renderHistory"/);
await request(base, '/in-my-room/room.mjs');
const handoff = await (await request(base, '/in-my-room/handoff.mjs')).text();
assert.match(handoff, /https:\/\/configurator\.norrmobler\.ru/);
await request(base, '/in-my-room/assets/room-demo-scene-1.jpg', {method:'HEAD'});
await request(base, '/api/generate', {method:'POST',status:401});

console.log('Calia configurator, private quote, NORR host restrictions and In My Room verified.');
