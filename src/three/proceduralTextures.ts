import * as THREE from 'three';
import { lonLatToShapeXY } from '../data/vietnamGeo';

export interface GeoBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Generates a cartographic basin texture with lat/lon coordinate grid,
 * bathymetric depth shading, compass rose, and traditional Thai brocade rim accent.
 */
export function createBasinGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep indigo-slate bathymetric gradient
  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.65,
  );
  grad.addColorStop(0, '#131d31');
  grad.addColorStop(0.55, '#0e1627');
  grad.addColorStop(1, '#090e19');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle coordinate graticule lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
  ctx.lineWidth = 1;
  const step = size / 16;
  for (let i = 0; i <= 16; i++) {
    const pos = i * step;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Finer sub-grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.035)';
  const subStep = step / 2;
  for (let i = 0; i <= 32; i++) {
    const pos = i * subStep;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Concentric cartographic rings
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.07)';
  ctx.lineWidth = 1.25;
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, r * (size * 0.115), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle Thai geometric brocade border motif along the outer frame
  const margin = 22;
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(margin, margin, size - margin * 2, size - margin * 2);

  // Traditional diamond motif ticks along frame
  ctx.fillStyle = 'rgba(245, 158, 11, 0.26)';
  const diamondCount = 28;
  const span = size - margin * 2;
  for (let i = 1; i < diamondCount; i++) {
    const p = margin + (span * i) / diamondCount;
    // Top & Bottom diamonds
    drawDiamond(ctx, p, margin, 4);
    drawDiamond(ctx, p, size - margin, 4);
    // Left & Right diamonds
    drawDiamond(ctx, margin, p, 4);
    drawDiamond(ctx, size - margin, p, 4);
  }

  // Minimal cartographic compass rose in bottom-right corner (East Sea area)
  const cx = size * 0.82;
  const cy = size * 0.78;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(0, 44);
  ctx.moveTo(-44, 0);
  ctx.lineTo(44, 0);
  ctx.stroke();

  // North arrow tip
  ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(-6, -24);
  ctx.lineTo(6, -24);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('B', 0, -50);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
}

/**
 * Generates aligned albedo and bump textures for Vietnam's mainland
 * topographic relief (Tây Bắc mountains, Trường Sơn range, Tây Nguyên highlands,
 * and alluvial deltas).
 */
export function createVietnamTerrainTextures(
  bounds: GeoBounds,
  maxAnisotropy: number,
): { albedoMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const width = 1024;
  const height = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base slate-basalt stone landmass
  aCtx.fillStyle = '#253247';
  aCtx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, width, height);

  // Helper to convert [lon, lat] -> canvas [px, py]
  // Note: ExtrudeGeometry top face has v=0 at minY (south) and v=1 at maxY (north),
  // while canvas py=0 is top (v=1).
  const toCanvasPx = (lon: number, lat: number): [number, number] => {
    const [sx, sy] = lonLatToShapeXY(lon, lat);
    const u = (sx - bounds.minX) / (bounds.maxX - bounds.minX);
    const v = (sy - bounds.minY) / (bounds.maxY - bounds.minY);
    return [u * width, (1 - v) * height];
  };

  // Mountain & highland relief zones (drawn softly for elevation shading)
  const highlands: {
    lon: number;
    lat: number;
    rx: number;
    ry: number;
    rot: number;
    albedo: string;
    bumpVal: number;
  }[] = [
    // Hoàng Liên Sơn & Tây Bắc (Lai Châu, Điện Biên, Sơn La, Yên Bái)
    {
      lon: 103.55,
      lat: 21.85,
      rx: 180,
      ry: 130,
      rot: -0.55,
      albedo: 'rgba(180, 130, 72, 0.36)',
      bumpVal: 225,
    },
    {
      lon: 104.25,
      lat: 21.15,
      rx: 130,
      ry: 90,
      rot: -0.45,
      albedo: 'rgba(160, 118, 70, 0.28)',
      bumpVal: 185,
    },
    // Đông Bắc (Hà Giang, Cao Bằng)
    {
      lon: 105.75,
      lat: 22.75,
      rx: 140,
      ry: 85,
      rot: 0.2,
      albedo: 'rgba(92, 118, 145, 0.28)',
      bumpVal: 170,
    },
    // Trường Sơn Bắc (Thanh Hóa - Nghệ An - Hà Tĩnh west)
    {
      lon: 104.95,
      lat: 19.35,
      rx: 135,
      ry: 80,
      rot: -0.75,
      albedo: 'rgba(175, 112, 65, 0.30)',
      bumpVal: 175,
    },
    // Trường Sơn Trung (Quảng Bình - Quảng Nam)
    {
      lon: 107.1,
      lat: 16.3,
      rx: 110,
      ry: 65,
      rot: -0.8,
      albedo: 'rgba(98, 122, 148, 0.25)',
      bumpVal: 155,
    },
    // Tây Nguyên (Kon Tum - Gia Lai - Đắk Lắk - Lâm Đồng)
    {
      lon: 108.05,
      lat: 12.85,
      rx: 145,
      ry: 95,
      rot: 1.35,
      albedo: 'rgba(84, 136, 124, 0.28)',
      bumpVal: 185,
    },
    // Đồng bằng Sông Hồng & ĐBSCL subtle alluvial tint
    {
      lon: 106.05,
      lat: 20.7,
      rx: 80,
      ry: 65,
      rot: 0,
      albedo: 'rgba(56, 86, 118, 0.32)',
      bumpVal: 35,
    },
    {
      lon: 105.65,
      lat: 9.75,
      rx: 125,
      ry: 95,
      rot: 0.3,
      albedo: 'rgba(52, 82, 112, 0.32)',
      bumpVal: 28,
    },
  ];

  for (const h of highlands) {
    const [cx, cy] = toCanvasPx(h.lon, h.lat);

    // Albedo glow
    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(h.rot);
    const ag = aCtx.createRadialGradient(0, 0, 10, 0, 0, h.rx);
    ag.addColorStop(0, h.albedo);
    ag.addColorStop(1, 'rgba(37, 50, 71, 0)');
    aCtx.fillStyle = ag;
    aCtx.scale(1, h.ry / h.rx);
    aCtx.beginPath();
    aCtx.arc(0, 0, h.rx, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();

    // Bump height
    bCtx.save();
    bCtx.translate(cx, cy);
    bCtx.rotate(h.rot);
    const bg = bCtx.createRadialGradient(0, 0, 8, 0, 0, h.rx);
    bg.addColorStop(0, `rgb(${h.bumpVal}, ${h.bumpVal}, ${h.bumpVal})`);
    bg.addColorStop(1, 'rgba(24, 24, 24, 0)');
    bCtx.fillStyle = bg;
    bCtx.scale(1, h.ry / h.rx);
    bCtx.beginPath();
    bCtx.arc(0, 0, h.rx, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  // Subtle topographic contour lines across the landmass
  aCtx.strokeStyle = 'rgba(226, 232, 240, 0.05)';
  aCtx.lineWidth = 1;
  for (let y = 16; y < height; y += 20) {
    aCtx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const wave = Math.sin(x * 0.02 + y * 0.015) * 4 + Math.cos(x * 0.045 - y * 0.02) * 3;
      if (x === 0) aCtx.moveTo(x, y + wave);
      else aCtx.lineTo(x, y + wave);
    }
    aCtx.stroke();
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { albedoMap, bumpMap };
}

/**
 * Generates a soft radial contact shadow texture for grounding the map plinth.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(2, 6, 15, 0.85)');
  grad.addColorStop(0.55, 'rgba(2, 6, 15, 0.42)');
  grad.addColorStop(1, 'rgba(2, 6, 15, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
