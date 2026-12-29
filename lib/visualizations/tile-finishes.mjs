// Legacy floor plans store the feed ID; the wall editor prefixes the same ID.
const catalogId = id => String(id ?? '').replace(/^norrmobler:/, '');

export async function attachTileFinishes(manifest, products, lookup) {
  const definitions = new Map();
  const used = new Set();
  function remember(id, finish) {
    if (!id || typeof finish !== 'string' || !finish.trim()) return;
    const label = finish.trim();
    definitions.set(catalogId(id), /^(полированная|глянцевая)$/iu.test(label) ? 'Глянцевая' : label);
  }
  function use(id, finish) {
    if (!id) return;
    used.add(catalogId(id));
    remember(id, finish);
  }
  for (const p of products) remember(p.id, p.surfaceFinish ?? p.tile?.surfaceFinish ?? p.finish);
  for (const wall of manifest.walls) {
    for (const tile of wall.tiles) use(tile.productId);
    for (const patch of wall.finishes ?? []) {
      if (patch.surface?.kind === 'tile') use(patch.surface.productId);
    }
  }
  for (const surface of manifest.visibleSurfaces ?? []) use(surface.tileProductId);
  for (const floor of manifest.floors) {
    const tiles = [floor.product ?? floor.tile, ...Object.values(floor.tileCells ?? {}).map(c => c.product)];
    for (const p of tiles) if (p && p.category !== 'parquet') use(p.id, p.tile?.surfaceFinish ?? p.surfaceFinish);
  }
  const missing = [...used].filter(id => !definitions.has(id));
  for (let i = 0; i < missing.length; i += 100) {
    const records = await lookup(missing.slice(i, i + 100));
    for (const p of records) remember(p.id, p.parameters?.find(f => f.name === 'Тип поверхности')?.value);
  }
  const finish = id => definitions.get(catalogId(id));
  const withFinish = (object, id) => finish(id) ? {...object, surfaceFinish:finish(id)} : object;
  const withProductFinish = p => ({
    ...withFinish(p, p.id),
    ...(p.tile && {tile:withFinish(p.tile, p.id)}),
  });
  const floorProducts = new Map(manifest.floors.map(f => [f.id, (f.product ?? f.tile)?.id]));
  return {...manifest,
    visibleSurfaces:manifest.visibleSurfaces?.map(s => withFinish(s, s.kind === 'floor' ? floorProducts.get(s.ownerId) : s.tileProductId)),
    walls:manifest.walls.map(w => ({...w, tiles:w.tiles.map(t => withFinish(t, t.productId)),
      finishes:w.finishes?.map(p => p.surface?.kind === 'tile' ? {...p, surface:withFinish(p.surface, p.surface.productId)} : p)})),
    floors:manifest.floors.map(f => ({...withFinish(f, (f.product ?? f.tile)?.id),
      ...(f.tile && {tile:withFinish(f.tile, f.tile.id)}),
      ...(f.product && {product:withProductFinish(f.product)}),
      ...(f.tileCells && {tileCells:Object.fromEntries(Object.entries(f.tileCells).map(([key, cell]) =>
        [key, cell.product ? {...withFinish(cell, cell.product.id), product:withProductFinish(cell.product)} : cell]))})})),
  };
}
