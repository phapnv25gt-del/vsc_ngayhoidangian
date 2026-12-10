export interface LonLat {
  lon: number;
  lat: number;
}

// Center of Vietnam for balanced projection in Three.js world space
export const VIETNAM_CENTER = {
  lon: 106.15,
  lat: 16.05,
};

const COS_REF = Math.cos((VIETNAM_CENTER.lat * Math.PI) / 180);
export const MAP_SCALE = 2.05; // 1 degree lat ≈ 2.05 world units

/**
 * Converts geographic [lon, lat] to Three.js planar shape coordinates [x, y]
 * When the ExtrudeGeometry is rotated -PI/2 on X:
 * - world X = shape.x (East is +X)
 * - world Y = extrusion height (+Y up)
 * - world Z = -shape.y (North is -Z)
 */
export function lonLatToShapeXY(lon: number, lat: number): [number, number] {
  const x = (lon - VIETNAM_CENTER.lon) * COS_REF * MAP_SCALE;
  const y = (lat - VIETNAM_CENTER.lat) * MAP_SCALE;
  return [x, y];
}

export function lonLatToWorldXZ(lon: number, lat: number): [number, number] {
  const [sx, sy] = lonLatToShapeXY(lon, lat);
  return [sx, -sy];
}

/**
 * Detailed Vietnam mainland coastal & land-border outline [lon, lat]
 * Ordered counter-clockwise starting from Móng Cái (Northeast coast)
 */
export const VIETNAM_MAINLAND_POLYGON: [number, number][] = [
  [108.05, 21.53], // Móng Cái
  [107.72, 21.33], // Tiên Yên
  [107.35, 21.02], // Cẩm Phả / Hạ Long
  [106.88, 20.86], // Hải Phòng
  [106.64, 20.42], // Thái Bình coast
  [106.15, 19.98], // Ninh Bình / Nga Sơn
  [105.92, 19.72], // Sầm Sơn (Thanh Hóa)
  [105.77, 19.28], // Tĩnh Gia
  [105.68, 18.80], // Cửa Lò (Nghệ An)
  [105.92, 18.42], // Hà Tĩnh coast
  [106.45, 18.04], // Đèo Ngang
  [106.64, 17.48], // Đồng Hới (Quảng Bình)
  [107.18, 16.90], // Cửa Tùng (Quảng Trị)
  [107.65, 16.58], // Thuận An (Huế)
  [108.15, 16.20], // Hải Vân
  [108.25, 16.05], // Đà Nẵng
  [108.58, 15.56], // Tam Kỳ
  [108.92, 15.12], // Quảng Ngãi coast
  [109.22, 14.35], // Hoài Nhơn (Bình Định)
  [109.26, 13.76], // Quy Nhơn
  [109.32, 13.10], // Tuy Hòa (Phú Yên)
  [109.45, 12.88], // Mũi Đại Lãnh
  [109.22, 12.24], // Nha Trang
  [109.20, 11.88], // Cam Ranh
  [109.04, 11.55], // Phan Rang
  [108.76, 11.24], // Mũi Dinh / Cà Ná
  [108.28, 10.92], // Mũi Né / Phan Thiết
  [107.75, 10.68], // La Gi
  [107.08, 10.34], // Vũng Tàu
  [106.82, 10.38], // Cần Giờ
  [106.75, 10.05], // Cửa Tiểu (Tiền Giang)
  [106.62, 9.76],  // Bến Tre / Trà Vinh
  [106.20, 9.42],  // Sóc Trăng
  [105.75, 9.18],  // Bạc Liêu
  [105.12, 8.64],  // Năm Căn
  [104.73, 8.56],  // Mũi Cà Mau
  [104.78, 8.95],  // Cà Mau west coast
  [105.05, 9.55],  // Rạch Giá
  [104.48, 10.38], // Hà Tiên
  [104.92, 10.62], // An Giang border
  [105.32, 10.88], // Đồng Tháp
  [105.86, 10.98], // Long An
  [106.04, 11.55], // Tây Ninh
  [106.65, 12.02], // Bình Phước
  [107.48, 12.22], // Đắk Nông
  [107.56, 12.92], // Đắk Lắk west
  [107.52, 13.68], // Gia Lai west
  [107.55, 14.68], // Kon Tum (Ngã ba Đông Dương)
  [107.35, 15.65], // Quảng Nam west
  [107.08, 16.18], // Thừa Thiên Huế west
  [106.62, 16.65], // Lao Bảo (Quảng Trị)
  [105.82, 17.55], // Quảng Bình west
  [105.18, 18.42], // Hương Sơn (Hà Tĩnh)
  [104.22, 19.22], // Kỳ Sơn (Nghệ An westernmost)
  [104.78, 19.72], // Quế Phong
  [104.45, 20.52], // Mường Lát (Thanh Hóa)
  [104.12, 20.72], // Mộc Châu / Vân Hồ
  [103.32, 20.92], // Sông Mã (Sơn La)
  [102.85, 21.38], // Điện Biên
  [102.14, 22.39], // A Pa Chải (Westernmost)
  [102.52, 22.68], // Mường Tè (Lai Châu)
  [103.35, 22.80], // Phong Thổ
  [103.96, 22.52], // Lào Cai
  [104.52, 22.88], // Xín Mần (Hà Giang)
  [105.32, 23.39], // Lũng Cú (Northernmost)
  [105.92, 22.96], // Bảo Lạc (Cao Bằng)
  [106.68, 22.85], // Trùng Khánh
  [106.62, 22.02], // Đồng Đăng (Lạng Sơn)
  [107.18, 21.82], // Bình Liêu
  [108.05, 21.53], // Back to Móng Cái
];

/**
 * Geographic zone overlays inside Vietnam to help contextualize
 * the Tây Bắc & Bắc Trung Bộ Thái heartlands and Tây Nguyên migration zone
 */
export const ETHNOGRAPHIC_REGIONS: {
  id: string;
  name: string;
  color: string;
  polygon: [number, number][];
}[] = [
  {
    id: 'tay-bac',
    name: 'Vùng Tây Bắc (Cái nôi Thái Đen & Thái Trắng)',
    color: '#D97706',
    polygon: [
      [102.14, 22.39],
      [102.52, 22.68],
      [103.35, 22.80],
      [103.96, 22.52],
      [104.78, 21.95],
      [105.45, 21.05],
      [105.35, 20.48],
      [104.75, 20.52],
      [104.12, 20.72],
      [103.32, 20.92],
      [102.85, 21.38],
      [102.14, 22.39],
    ],
  },
  {
    id: 'bac-trung-bo-tay',
    name: 'Miền Tây Thanh Hóa – Nghệ An',
    color: '#EA580C',
    polygon: [
      [104.45, 20.52],
      [105.42, 20.42],
      [105.55, 19.65],
      [105.28, 18.85],
      [104.65, 18.68],
      [104.22, 19.22],
      [104.78, 19.72],
      [104.45, 20.52],
    ],
  },
  {
    id: 'tay-nguyen',
    name: 'Vùng Tây Nguyên (Cộng đồng di cư mới)',
    color: '#059669',
    polygon: [
      [107.55, 14.68],
      [108.38, 14.55],
      [108.62, 13.45],
      [108.58, 12.15],
      [108.35, 11.42],
      [107.45, 11.55],
      [107.48, 12.22],
      [107.56, 12.92],
      [107.52, 13.68],
      [107.55, 14.68],
    ],
  },
];

export const MAJOR_RIVERS: {
  id: string;
  name: string;
  points: [number, number][];
}[] = [
  {
    id: 'song-da',
    name: 'Sông Đà',
    points: [
      [102.82, 22.55],
      [103.18, 22.10],
      [103.65, 21.65],
      [104.12, 21.38],
      [104.68, 21.02],
      [105.18, 20.82],
      [105.35, 21.22],
    ],
  },
  {
    id: 'song-hong',
    name: 'Sông Hồng',
    points: [
      [103.96, 22.52],
      [104.45, 22.15],
      [104.88, 21.72],
      [105.35, 21.22],
      [105.84, 21.02],
      [106.52, 20.30],
    ],
  },
  {
    id: 'song-ma',
    name: 'Sông Mã',
    points: [
      [103.22, 21.28],
      [103.75, 21.02],
      [104.42, 20.68],
      [105.05, 20.35],
      [105.85, 19.78],
    ],
  },
  {
    id: 'song-lam',
    name: 'Sông Lam (Sông Cả)',
    points: [
      [104.25, 19.38],
      [104.68, 19.22],
      [105.05, 19.02],
      [105.45, 18.88],
      [105.72, 18.78],
    ],
  },
];

export interface IslandCluster {
  id: string;
  name: string;
  kind: 'single' | 'archipelago';
  center: [number, number];
  dots?: [number, number][];
  radius?: number;
}

export const VIETNAM_ISLANDS: IslandCluster[] = [
  {
    id: 'phu-quoc',
    name: 'Đảo Phú Quốc',
    kind: 'single',
    center: [103.98, 10.24],
    radius: 0.24,
  },
  {
    id: 'con-dao',
    name: 'Côn Đảo',
    kind: 'single',
    center: [106.60, 8.69],
    radius: 0.13,
  },
  {
    id: 'hoang-sa',
    name: 'Quần đảo Hoàng Sa (Việt Nam)',
    kind: 'archipelago',
    center: [111.75, 16.52],
    dots: [
      [111.55, 16.65],
      [111.82, 16.82],
      [112.10, 16.55],
      [111.68, 16.28],
      [112.32, 16.75],
    ],
  },
  {
    id: 'truong-sa',
    name: 'Quần đảo Trường Sa (Việt Nam)',
    kind: 'archipelago',
    center: [112.45, 10.15],
    dots: [
      [111.92, 8.65],
      [112.25, 9.65],
      [112.65, 10.35],
      [113.05, 10.75],
      [112.88, 9.25],
      [113.45, 9.85],
    ],
  },
];
