const tileSizes = { Miura: 0.09, 'Touch Point': 0.15 };

function fabricMaterial(THREE, texture, upholstery) {
  const tileSize = tileSizes[upholstery.collection] ?? 0.22;
  const meanColor = texture.userData.caliaMeanColor;
  const period = texture.userData.caliaRepeatWeave ? 'vec2(0.0055, 0.004)' : String(tileSize);
  const material = upholstery.kind === 'leather'
    ? new THREE.MeshPhysicalMaterial({ map:texture, roughness:.52, metalness:0, side:THREE.DoubleSide,
      clearcoat:.12, clearcoatRoughness:.48, ior:1.45, specularIntensity:.5 })
    : new THREE.MeshStandardMaterial({ map:texture, roughness:.94, metalness:0, side:THREE.DoubleSide });

  material.onBeforeCompile = shader => {
    const varyings = 'varying vec3 vCaliaPosition; varying vec3 vCaliaNormal;\n';
    shader.vertexShader = varyings + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCaliaPosition=position;vCaliaNormal=normal;');
    shader.fragmentShader = varyings + shader.fragmentShader;
    if (meanColor) {
      shader.uniforms.caliaBaseColor = {
        value: new THREE.Color().setRGB(...meanColor, THREE.SRGBColorSpace),
      };
      shader.fragmentShader = 'uniform vec3 caliaBaseColor;\n' + shader.fragmentShader;
    }

    // Preserve the strength of the grain when projections overlap on curved surfaces.
    const blend = meanColor ? `
      vec3 caliaGrain = (caliaX - caliaBaseColor) * caliaBlend.x
        + (caliaY - caliaBaseColor) * caliaBlend.y
        + (caliaZ - caliaBaseColor) * caliaBlend.z;
      diffuseColor.rgb *= clamp(caliaBaseColor + caliaGrain / max(length(caliaBlend), 0.0001), 0.0, 1.0);
    ` : `
      diffuseColor.rgb *= (caliaX * caliaBlend.x + caliaY * caliaBlend.y + caliaZ * caliaBlend.z)
        / max(dot(caliaBlend, vec3(1.0)), 0.0001);
    `;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 caliaBlend = pow(abs(normalize(vCaliaNormal)), vec3(2.0));
      vec3 caliaX = texture2D(map, vCaliaPosition.zy / ${period}).rgb;
      vec3 caliaY = texture2D(map, vCaliaPosition.xz / ${period}).rgb;
      vec3 caliaZ = texture2D(map, vCaliaPosition.xy / ${period}).rgb;
      ${blend}
    `);
  };
  material.customProgramCacheKey = () => `calia-continuous-upholstery-${period}-${meanColor ? 'grain' : 'pattern'}`;
  return material;
}

export function applyCaliaUpholstery(THREE, object, texture, fabric, baseOptions) {
  const upholstery = fabricMaterial(THREE, texture, fabric);
  const base = new THREE.MeshStandardMaterial({color:0x272522,roughness:.65,side:THREE.DoubleSide,...baseOptions});
  const oldMaterials = new Set();
  const seatMaterials = new Map();
  const headrestMaterials = new Map();
  const accents = new Map();
  let movingUpholstery;
  object.traverse(node => {
    if (!node.isMesh) return;
    const list = Array.isArray(node.material) ? node.material : [node.material];
    list.forEach(material => oldMaterials.add(material));
    const seat = node.userData.caliaSeatSide;
    if (seat && !seatMaterials.has(seat)) seatMaterials.set(seat, fabricMaterial(THREE, texture, fabric));
    if (node.userData.caliaMovingPart && !movingUpholstery) movingUpholstery=fabricMaterial(THREE,texture,fabric);
    const headrest = node.userData.caliaHeadrest;
    if (headrest !== undefined && !headrestMaterials.has(headrest)) headrestMaterials.set(headrest, fabricMaterial(THREE, texture, fabric));
    const fabricSlot = headrestMaterials.get(headrest) ??
      (node.userData.caliaMovingPart ? movingUpholstery : seatMaterials.get(seat) ?? upholstery);
    const accentOptions=node.userData.accentMaterial;
    if(accentOptions&&!accents.has(accentOptions))accents.set(accentOptions,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,...accentOptions}));
    const accent=accents.get(accentOptions);
    const mapped = list.map((_, index) => node.userData.baseMaterialSlots[index] ? base :
      node.userData.accentMaterialSlots?.[index]&&accent?accent:fabricSlot);
    node.material = Array.isArray(node.material) ? mapped : mapped[0];
  });
  oldMaterials.forEach(material => material.dispose());
  return [upholstery, base, movingUpholstery, seatMaterials];
}
