export function splitChairSupport(geometry, height, supportSlot, bottomLimit = Infinity) {
  const positions = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const parents = Int32Array.from({length:positions.count}, (_, vertex) => vertex);
  function root(vertex) {
    while (parents[vertex] !== vertex) {
      parents[vertex] = parents[parents[vertex]];
      vertex = parents[vertex];
    }
    return vertex;
  }
  for (let face = 0; face < index.count; face += 3) {
    const connected = root(index.getX(face));
    parents[root(index.getX(face + 1))] = connected;
    parents[root(index.getX(face + 2))] = connected;
  }
  const tops = new Map();
  const bottoms = new Map();
  for (let vertex = 0; vertex < positions.count; vertex++) {
    const part = root(vertex);
    const y = positions.getY(vertex);
    tops.set(part, Math.max(tops.get(part) ?? -Infinity, y));
    bottoms.set(part, Math.min(bottoms.get(part) ?? Infinity, y));
  }
  const groups = geometry.groups.length ? geometry.groups.slice() : [{start:0, count:index.count, materialIndex:0}];
  const upholstery = [], support = [];
  geometry.clearGroups();
  for (const {start,count,materialIndex=0} of groups) {
    const first = upholstery.length;
    for (let face = start; face < start + count; face += 3) {
      const a = index.getX(face), b = index.getX(face+1), c = index.getX(face+2);
      const part = root(a);
      (tops.get(part) <= height && bottoms.get(part) <= bottomLimit ? support : upholstery).push(a,b,c);
    }
    if (upholstery.length > first) geometry.addGroup(first, upholstery.length-first, materialIndex);
  }
  if (support.length) geometry.addGroup(upholstery.length, support.length, supportSlot);
  geometry.setIndex(upholstery.concat(support));
  return support.length > 0;
}
