import * as THREE from 'three';

export interface HouseTextures {
  woodAlbedo: THREE.CanvasTexture;
  thatchAlbedo: THREE.CanvasTexture;
  bambooWeave: THREE.CanvasTexture;
  brocadeFabric: THREE.CanvasTexture;
  groundTerrain: THREE.CanvasTexture;
  dispose: () => void;
}

export function createHouseTextures(maxAnisotropy: number): HouseTextures {
  const woodAlbedo = generateWoodTexture(maxAnisotropy);
  const thatchAlbedo = generateThatchTexture(maxAnisotropy);
  const bambooWeave = generateBambooWeaveTexture(maxAnisotropy);
  const brocadeFabric = generateThaiBrocadeTexture(maxAnisotropy);
  const groundTerrain = generateValleyGroundTexture(maxAnisotropy);

  return {
    woodAlbedo,
    thatchAlbedo,
    bambooWeave,
    brocadeFabric,
    groundTerrain,
    dispose: () => {
      woodAlbedo.dispose();
      thatchAlbedo.dispose();
      bambooWeave.dispose();
      brocadeFabric.dispose();
      groundTerrain.dispose();
    },
  };
}

function generateWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e331f';
  ctx.fillRect(0, 0, size, size);

  // Longitudinal aged teak / ironwood grain streaks
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const w = 1 + Math.random() * 4;
    const tone = Math.random() > 0.5 ? 'rgba(38, 22, 11, 0.35)' : 'rgba(110, 75, 45, 0.25)';
    ctx.fillStyle = tone;
    ctx.fillRect(x, 0, w, size);
  }

  // Plank seams for floor / decking
  ctx.strokeStyle = 'rgba(20, 11, 5, 0.55)';
  ctx.lineWidth = 2;
  for (let x = 64; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function generateThatchTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f5836';
  ctx.fillRect(0, 0, size, size);

  // Layered thatch grass bundles
  for (let y = 0; y < size; y += 28) {
    ctx.fillStyle = 'rgba(42, 31, 16, 0.45)';
    ctx.fillRect(0, y, size, 4);
  }

  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 10 + Math.random() * 20;
    const hue = Math.random();
    ctx.strokeStyle =
      hue > 0.6
        ? 'rgba(164, 134, 82, 0.48)'
        : hue > 0.25
          ? 'rgba(95, 74, 42, 0.55)'
          : 'rgba(54, 41, 22, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function generateBambooWeaveTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7a603b';
  ctx.fillRect(0, 0, size, size);

  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const alt = ((x / cell + y / cell) & 1) === 0;
      ctx.fillStyle = alt ? '#8f7248' : '#654e2e';
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.strokeStyle = 'rgba(35, 25, 12, 0.35)';
      ctx.strokeRect(x, y, cell, cell);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function generateThaiBrocadeTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Traditional indigo-dyed base with crimson & gold geometric diamonds
  ctx.fillStyle = '#18223d';
  ctx.fillRect(0, 0, size, size);

  const bands = [
    { y: 0, h: 64, color: '#9f1239' },
    { y: 128, h: 48, color: '#b45309' },
    { y: 256, h: 64, color: '#9f1239' },
    { y: 384, h: 48, color: '#047857' },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, b.y, size, b.h);
  }

  // Woven diamond lattice motifs (Hoa văn thổ cẩm Thái)
  const step = 32;
  for (let y = 16; y < size; y += step) {
    for (let x = 16; x < size; x += step) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x, y + 10);
      ctx.lineTo(x - 10, y);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function generateValleyGroundTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    40,
    size * 0.5,
    size * 0.5,
    size * 0.5,
  );
  grad.addColorStop(0, '#36452b');
  grad.addColorStop(0.32, '#2d4026');
  grad.addColorStop(0.7, '#1f2d1d');
  grad.addColorStop(1, '#0b101b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle dirt courtyard under stilts
  const yardGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    10,
    size * 0.5,
    size * 0.5,
    140,
  );
  yardGrad.addColorStop(0, 'rgba(104, 82, 54, 0.72)');
  yardGrad.addColorStop(0.6, 'rgba(92, 74, 49, 0.35)');
  yardGrad.addColorStop(1, 'rgba(54, 69, 43, 0)');
  ctx.fillStyle = yardGrad;
  ctx.fillRect(0, 0, size, size);

  // Pebble & grass speckles
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle =
      Math.random() > 0.5
        ? 'rgba(84, 110, 62, 0.28)'
        : 'rgba(65, 53, 36, 0.25)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
