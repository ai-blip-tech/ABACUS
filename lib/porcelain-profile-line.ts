type Point = [number, number];
const horizontalSlope = Math.tan(10 * Math.PI / 180);
export const profileSnapColor = "#26985e";

// The same tolerance applies on a drawing in mm and on a wall plane in metres.
export function levelEndpoint(anchor: readonly number[], cursor: readonly number[]): {point: Point; level: boolean} {
  const dx = Math.abs(cursor[0] - anchor[0]);
  const level = dx > 0 && Math.abs(cursor[1] - anchor[1]) <= dx * horizontalSlope;
  return {point: [cursor[0], level ? anchor[1] : cursor[1]], level};
}

export function translateProfile(points: number[][], anchor: number[], hit: number[], bounds: number[]) {
  const delta = [0,1].map(axis => {
    const coordinates = points.map(point => point[axis]);
    return Math.min(bounds[axis+2] - Math.max(...coordinates), Math.max(
      bounds[axis] - Math.min(...coordinates), Math.round(hit[axis] - anchor[axis])
    ));
  });
  return points.map(p => [p[0]+delta[0], p[1]+delta[1]]);
}
