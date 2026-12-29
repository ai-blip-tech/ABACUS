import { regionEditBaseline, displacedTilesForRegion } from './tile-region-edit.mjs';
import { shiftWallPattern, retainShiftedDecor } from './wall-pattern-phase.mjs';
import { fillRegion, replaceTileRegion } from './tile-wall-fill.mjs';

export const areaColors = ['#b9d8c7', '#f0c4a8', '#b2d0eb', '#dec3ed', '#f4db91', '#9ad8d8', '#edacb9', '#cedf99'];

export function wallAreas(wall: any, side: number, scope?: number[]) {
  const records = Object.values(wall.metadata?.roomDesignTileRegions || {}) as any[];
  return records.filter(r => r.side === side && (!scope || r.bounds[0] < scope[2] && r.bounds[2] > scope[0]));
}

// Peel back later layers before an edit, then put their individual tiles back in order.
// This preserves rotated or replaced tiles and reveals the layer underneath a deleted area.
export function editWallArea(wall: any, record: any, next: any, holes: number[][], shiftPattern = false) {
  const metadata = wall.metadata || {};
  const records = { ...metadata.roomDesignTileRegions };
  const ordered = wallAreas(wall, record.side);
  const later = ordered.slice(ordered.findIndex(r => r.id === record.id) + 1);
  let pieces = metadata.roomDesignTiles || [];
  const layers = new Map();
  for (const region of [...later].reverse().concat(record)) {
    if (!region.productId) continue;
    const group = pieces.filter((p: any) => p.grid?.groupId === region.id);
    layers.set(region.id, group);
    pieces = regionEditBaseline(pieces, group, region);
  }
  if (next) records[record.id] = next;
  else delete records[record.id];
  for (const region of [next, ...later]) {
    if (!region?.productId) continue;
    let group = layers.get(region.id);
    if (region === next) {
      const length = Math.hypot(wall.end[0]-wall.start[0], wall.end[1]-wall.start[1]);
      const { productId, angle, joint, grout, origin } = region;
      const result = fillRegion(length, wall.height, region.side, {productId, angle, joint, grout, origin}, holes, region.bounds);
      const previousOrigin = group?.[0]?.grid?.origin;
      if(shiftPattern && previousOrigin && origin){
        const moved=shiftWallPattern(group,origin[0]-previousOrigin[0],origin[1]-previousOrigin[1]);
        group=retainShiftedDecor(result.pieces,moved);
      }else group=result.pieces;
      for (const p of group) {
        p.grid.groupId = region.id;
        p.id = region.id + '_' + p.grid.row + '_' + p.grid.column;
      }
    }
    records[region.id] = { ...region, displacedTiles: displacedTilesForRegion(pieces, region.side, region.bounds) };
    pieces = replaceTileRegion(pieces, group, region.side, region.bounds);
  }
  return { ...metadata, roomDesignTiles: pieces, roomDesignTileRegions: records,
    roomDesignTileFillReport: { ...metadata.roomDesignTileFillReport, [record.side]: undefined } };
}
