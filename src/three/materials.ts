import * as THREE from 'three';

export interface SceneMaterials {
  basinPlate: THREE.MeshStandardMaterial;
  pedestalTrim: THREE.MeshStandardMaterial;
  landmassTop: THREE.MeshStandardMaterial;
  landmassSide: THREE.MeshStandardMaterial;
  islandLand: THREE.MeshStandardMaterial;
  riverRibbon: THREE.MeshStandardMaterial;
  spireBase: THREE.MeshStandardMaterial;
  spireRingGold: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSceneMaterials(
  basinTexture: THREE.CanvasTexture,
  terrainAlbedo: THREE.CanvasTexture,
  terrainBump: THREE.CanvasTexture,
  contactShadowTexture: THREE.CanvasTexture,
): SceneMaterials {
  const basinPlate = new THREE.MeshStandardMaterial({
    map: basinTexture,
    roughness: 0.78,
    metalness: 0.14,
  });

  const pedestalTrim = new THREE.MeshStandardMaterial({
    color: 0x92682a,
    roughness: 0.28,
    metalness: 0.86,
  });

  const landmassTop = new THREE.MeshStandardMaterial({
    map: terrainAlbedo,
    bumpMap: terrainBump,
    bumpScale: 0.14,
    roughness: 0.62,
    metalness: 0.08,
  });

  const landmassSide = new THREE.MeshStandardMaterial({
    color: 0x182234,
    roughness: 0.45,
    metalness: 0.35,
  });

  const islandLand = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.15,
  });

  const riverRibbon = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.1,
  });

  const spireBase = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.72,
  });

  const spireRingGold = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.88,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  return {
    basinPlate,
    pedestalTrim,
    landmassTop,
    landmassSide,
    islandLand,
    riverRibbon,
    spireBase,
    spireRingGold,
    contactShadow,
    dispose: () => {
      basinPlate.dispose();
      pedestalTrim.dispose();
      landmassTop.dispose();
      landmassSide.dispose();
      islandLand.dispose();
      riverRibbon.dispose();
      spireBase.dispose();
      spireRingGold.dispose();
      contactShadow.dispose();
    },
  };
}

/**
 * Returns calibrated density color along a warm Thai brocade ramp:
 * Low -> Slate Teal / Sage -> Ochre -> Amber Gold -> Deep Crimson
 */
export function getPopulationColorHex(ratio01: number): number {
  const c = new THREE.Color();
  if (ratio01 > 0.65) {
    const t = (ratio01 - 0.65) / 0.35;
    c.set('#F59E0B').lerp(new THREE.Color('#E11D48'), t);
  } else if (ratio01 > 0.28) {
    const t = (ratio01 - 0.28) / 0.37;
    c.set('#D97706').lerp(new THREE.Color('#F59E0B'), t);
  } else if (ratio01 > 0.08) {
    const t = (ratio01 - 0.08) / 0.2;
    c.set('#34D399').lerp(new THREE.Color('#D97706'), t);
  } else {
    c.set('#38BDF8').lerp(new THREE.Color('#34D399'), ratio01 / 0.08);
  }
  return c.getHex();
}
