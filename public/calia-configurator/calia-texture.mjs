function mirrorIndex(index, size) {
  if (index < 0) return -index - 1;
  return index < size ? index : 2 * size - index - 1;
}

// Retain the colour and local grain of the swatch while removing the lighting in
// the photo. The renderer mirrors each tile at its edges, without blending them.
export function continuousSwatchPixels(rgba, width, height, { radius = 14, detail = .85, meanColor } = {}) {
  if (rgba.length !== width * height * 4 || width < 2 || height < 2) throw new Error('Invalid swatch image.');
  const r = Math.max(1,Math.min(Math.round(radius),Math.floor((Math.min(width,height)-1)/2)));
  const diameter = r*2+1, horizontal = new Float32Array(width*height*3), mean = [0,0,0];
  for (let y=0;y<height;y++) {
    const sums=[0,0,0];
    for (let x=-r;x<=r;x++) for (let c=0;c<3;c++) sums[c]+=rgba[(y*width+mirrorIndex(x,width))*4+c];
    for (let x=0;x<width;x++) {
      const pixel=y*width+x;
      for(let c=0;c<3;c++) {
        horizontal[pixel*3+c]=sums[c]/diameter;
        mean[c]+=rgba[pixel*4+c];
        sums[c]+=rgba[(y*width+mirrorIndex(x+r+1,width))*4+c]-rgba[(y*width+mirrorIndex(x-r,width))*4+c];
      }
    }
  }
  for(let c=0;c<3;c++) mean[c]/=width*height;
  if(meanColor)meanColor.push(...mean.map(channel=>channel/255));
  const result = new Uint8ClampedArray(rgba.length);
  for(let x=0;x<width;x++) {
    const sums=[0,0,0];
    for(let y=-r;y<=r;y++) for(let c=0;c<3;c++) sums[c]+=horizontal[(mirrorIndex(y,height)*width+x)*3+c];
    for(let y=0;y<height;y++) {
      const pixel=y*width+x;
      const grain=.2126*(rgba[pixel*4]-sums[0]/diameter)+
        .7152*(rgba[pixel*4+1]-sums[1]/diameter)+
        .0722*(rgba[pixel*4+2]-sums[2]/diameter);
      for(let c=0;c<3;c++) {
        result[pixel*4+c]=mean[c]+grain*detail;
        sums[c]+=horizontal[(mirrorIndex(y+r+1,height)*width+x)*3+c]-horizontal[(mirrorIndex(y-r,height)*width+x)*3+c];
      }
      result[pixel*4+3]=rgba[pixel*4+3];
    }
  }
  return result;
}

const textureSettings = {
  Miura: {radius:12,detail:.85},
  'Rete 3D': {radius:8,detail:.52},
  'Touch Point': {radius:10,detail:.85},
};

// Measure a repeat in the regular mesh of Rete 3D. The swatch photographs
// have different magnifications, so a fixed-size crop would cut through stitches.
function meshPeriod(pixels, width, height, vertical) {
  const stride = vertical ? width : 1;
  const start = vertical ? 11 : 15;
  const end = vertical ? 21 : 27;
  const scores = [];
  const startX = Math.floor(width / 2) - 24;
  const startY = Math.floor(height / 2) - 24;
  for (let shift = start; shift <= end; shift++) {
    let error = 0;
    for (let y = startY; y < startY + 48; y += 2) {
      for (let x = startX; x < startX + 48; x += 2) {
        const i = y * width + x;
        error += (pixels[i * 4] - pixels[(i + shift * stride) * 4]) ** 2;
      }
    }
    scores.push(error);
  }
  const best = scores.indexOf(Math.min(...scores));
  const left = scores[best - 1], right = scores[best + 1], current = scores[best];
  const curvature = left + right - current * 2;
  return start + best + (curvature > 0 ? (left - right) / (2 * curvature) : 0);
}

function reteWeaveTile(swatch, pixels) {
  const width = meshPeriod(pixels, swatch.width, swatch.height, false);
  const height = meshPeriod(pixels, swatch.width, swatch.height, true);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 32;
  const context = tile.getContext('2d');
  // Average adjacent repeats to retain the shape of the weave and remove photo noise.
  for (let i = 0; i < 9; i++) {
    context.globalAlpha = 1 / (i + 1);
    const x = swatch.width / 2 + (i % 3 - 1.5) * width;
    const y = swatch.height / 2 + (Math.floor(i / 3) - 1.5) * height;
    context.drawImage(swatch, x, y, width, height, 0, 0, tile.width, tile.height);
  }
  return tile;
}

export function prepareContinuousSwatch(texture, upholstery) {
  if(upholstery.standard===false)return texture;
  const image=texture.image,canvas=document.createElement('canvas');
  canvas.width=image.naturalWidth||image.width;canvas.height=image.naturalHeight||image.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height);
  const meanColor=[];
  const settings=textureSettings[upholstery.collection]??{detail:upholstery.kind==='leather'?.75:.85};
  pixels.data.set(continuousSwatchPixels(pixels.data,canvas.width,canvas.height,{...settings,meanColor}));
  context.putImageData(pixels,0,0);
  const repeatWeave = upholstery.collection === 'Rete 3D';
  texture.image = repeatWeave ? reteWeaveTile(canvas, pixels.data) : canvas;
  texture.userData.caliaMeanColor = meanColor;
  texture.userData.caliaRepeatWeave = repeatWeave;
  texture.needsUpdate = true;
  return texture;
}
