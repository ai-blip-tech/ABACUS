const baseClearance = .072;
const upperBase = .25;
const visibleFootScale = 2 / 3;

function lowerTaylorBase(y) {
  if (y <= baseClearance) return y * visibleFootScale;
  if (y >= upperBase) return y;
  const t = (y - baseClearance) / (upperBase - baseClearance);
  const ease = t * t * (3 - 2 * t);
  return y - baseClearance * (1 - visibleFootScale) * (1 - ease);
}

// The factory skirt has long triangles along its lower outline. Slice those
// edges ahead of the deformation to sample the rounded profile without kinks.
export function subdivideTaylorHem(geometry, halfWidth, Float32BufferAttribute) {
  const position = geometry.attributes.position;
  const positions = Array.from(position.array);
  const sourceIndex = geometry.index.array;
  const hasGroups = geometry.groups.length > 0;
  const groups = (hasGroups ? geometry.groups : [{start:0, count:sourceIndex.length, materialIndex:0}])
    .map(({start, count, materialIndex}) => ({indices:Array.from(sourceIndex.slice(start,start+count)), materialIndex}));
  const bounds = [Infinity,Infinity,-Infinity,-Infinity];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y);
  }
  if (bounds[1] > .133 || bounds[3] < .065 ||
      (bounds[0] > -halfWidth + .065 && bounds[2] < halfWidth - .065)) return;

  const xDistances = [.021,.036,.051,.066];
  const hemTop = .134;
  const planes = [[1,.086],[1,.100],[1,.116],[1,hemTop],
    ...xDistances.flatMap(distance => [[0,halfWidth-distance],[0,distance-halfWidth]])];
  for (const [axis, plane] of planes) {
    if (plane <= bounds[axis] || plane >= bounds[axis+2]) continue;
    const intersections = new Map();
    function edgeVertex(a, b, da, db) {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      const existing = intersections.get(key);
      if (existing !== undefined) return existing;
      const vertex = positions.length / 3;
      intersections.set(key, vertex);
      const fraction = da / (da - db);
      for (let axisIndex = 0; axisIndex < 3; axisIndex++) {
        positions.push(axisIndex === axis ? plane :
          positions[a * 3 + axisIndex] + fraction * (positions[b * 3 + axisIndex] - positions[a * 3 + axisIndex]));
      }
      return vertex;
    }
    for (const group of groups) {
      const next = [];
      for (let i = 0; i < group.indices.length; i += 3) {
        const triangle = group.indices.slice(i,i+3);
        const offsets = triangle.map(index => positions[index * 3 + axis] - plane);
        const epsilon = 1e-7;
        if (axis === 0 && triangle.some(index => positions[index * 3 + 1] > hemTop + epsilon)) {
          // Match the lower triangles' subdivisions on the shared edge.
          // The rest of the upper upholstery does not need the hem cuts.
          const edge = triangle.findIndex((a, i) => {
            const j = (i + 1) % 3;
            return Math.abs(positions[a * 3 + 1] - hemTop) <= epsilon &&
              Math.abs(positions[triangle[j] * 3 + 1] - hemTop) <= epsilon &&
              offsets[i] * offsets[j] < -epsilon * epsilon &&
              Math.min(Math.abs(offsets[i]), Math.abs(offsets[j])) > epsilon;
          });
          if (edge < 0) next.push(...triangle);
          else {
            const j = (edge + 1) % 3;
            const a = triangle[edge], b = triangle[j], c = triangle[(edge + 2) % 3];
            const mid = edgeVertex(a, b, offsets[edge], offsets[j]);
            next.push(a, mid, c, mid, b, c);
          }
          continue;
        }
        if (Math.min(...offsets) >= -1e-7 || Math.max(...offsets) <= 1e-7) {
          next.push(...triangle);
          continue;
        }
        const sides = [[],[]];
        for (let edge = 0; edge < 3; edge++) {
          const nextEdge = (edge+1)%3;
          const a = triangle[edge], b = triangle[nextEdge];
          const da = offsets[edge], db = offsets[nextEdge];
          if (da >= -1e-7) sides[0].push(a);
          if (da <= 1e-7) sides[1].push(a);
          if (da*db >= 0 || Math.abs(da) <= 1e-7 || Math.abs(db) <= 1e-7) continue;
          const vertex = edgeVertex(a, b, da, db);
          sides[0].push(vertex);
          sides[1].push(vertex);
        }
        for (const side of sides) {
          for (let k = 1; k < side.length-1; k++) next.push(side[0],side[k],side[k+1]);
        }
      }
      group.indices = next;
    }
  }

  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.clearGroups();
  let start = 0;
  for (const {indices,materialIndex} of groups) {
    if (hasGroups) geometry.addGroup(start,indices.length,materialIndex);
    start += indices.length;
  }
  geometry.setIndex(groups.flatMap(group=>group.indices));
}

// Round the outer arm and frame silhouette in assembled coordinates so adjacent
// meshes and the stitching follow the same upholstery surface.
export function shapeTaylorVertex(x, y, z, halfWidth, depth, corner) {
  const outerSide = Math.sign(x);
  const sideInset = halfWidth - Math.abs(x);
  const front = corner && outerSide < 0 ? .97 - depth / 2 : depth / 2;
  const frontRadius = .105;
  // The upholstered frame below the loose arm cushion has its own inset edge.
  const frameInset = corner && outerSide > 0 ? 0 : .045 * Math.max(0, Math.min(1, (.44 - y) / .10));
  const frontDistance = front - frameInset - z;
  const rearDistance = z + depth / 2;
  const otherInset = Math.min(frontDistance, rearDistance);
  if (sideInset < frontRadius && otherInset < frontRadius) {
    // A cheek on the straight section ends before the front of the return.
    // Leave the interior row of the corner assembly alone.
    const dx = frontRadius - sideInset;
    const dz = frontRadius - otherInset;
    const length = Math.hypot(dx, dz);
    if (length > frontRadius) {
      const round = 1 - frontRadius / length;
      x -= outerSide * dx * round;
      z -= (frontDistance < rearDistance ? 1 : -1) * dz * round;
    }
  }

  // The top of the upholstered rear cheek is below the movable cushions.
  // Fade the rounding away from the rear so the arm pad keeps its profile.
  const cheekTop = .828;
  const cheekRadius = .105;
  if (sideInset < cheekRadius && y > cheekTop - cheekRadius && rearDistance < .27) {
    const dx = cheekRadius - sideInset;
    const dy = cheekRadius - Math.max(0, cheekTop - y);
    const length = Math.hypot(dx, dy);
    if (length > cheekRadius) {
      const fade = Math.max(0, Math.min(1, (.27 - rearDistance) / .14));
      const round = fade * (1 - cheekRadius / length);
      x -= outerSide * dx * round;
      y -= dy * round;
    }
  }

  // The upholstered skirt is slightly inset from the loose arm pads.
  // Round its lower edge in the front elevation, above the PVC feet.
  const hemRadius = .055;
  const hemSide = Math.max(0, sideInset - .010);
  const hemBottom = Math.max(0, y - .078);
  if (y >= .065 && hemSide < hemRadius && hemBottom < hemRadius) {
    const dx = hemRadius - hemSide;
    const dy = hemRadius - hemBottom;
    const length = Math.hypot(dx, dy);
    if (length > hemRadius) {
      const round = 1 - hemRadius / length;
      x -= outerSide * dx * round;
      y += dy * round;
    }
  }

  return [x, lowerTaylorBase(y), z];
}

// The return's 3DS puts its PVC feet and several upholstered seams in mat1.
// There is a gap between the feet and those seams in the supplied mesh.
export function splitTaylorCornerReturn(geometry) {
  const positions = geometry.attributes.position;
  const index = geometry.index;
  geometry.clearGroups();
  let start = 0;
  let current = 0;
  for (let offset = 0; offset < index.count; offset += 3) {
    const upholstery = positions.getY(index.getX(offset)) > .17;
    const slot = upholstery ? 1 : 0;
    if (slot !== current) {
      if (offset > start) geometry.addGroup(start, offset - start, current);
      start = offset;
      current = slot;
    }
  }
  geometry.addGroup(start, index.count - start, current);
}
