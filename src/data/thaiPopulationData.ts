export type ThaiSubgroupId =
  | 'all'
  | 'thai_den'
  | 'thai_trang'
  | 'bac_trung_bo'
  | 'di_cu';

export interface SubgroupMeta {
  id: ThaiSubgroupId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
}

export interface ProvinceThaiData {
  id: string;
  name: string;
  region: 'Tây Bắc' | 'Đông Bắc' | 'Đồng bằng Sông Hồng' | 'Bắc Trung Bộ' | 'Tây Nguyên' | 'Đông Nam Bộ';
  lon: number;
  lat: number;
  population: number;
  shareOfProvincePct: number;
  shareOfNationalThaiPct: number;
  primarySubgroup: Exclude<ThaiSubgroupId, 'all'>;
  subgroupBreakdown: Record<Exclude<ThaiSubgroupId, 'all'>, number>;
  keyDistricts: string[];
  culturalHighlight: string;
  riverBasin: string;
}

export interface MigrationCorridor {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  period: string;
  era: 'traditional' | 'modern';
  description: string;
}

export const NATIONAL_THAI_STATS = {
  totalPopulation2019: 1820950,
  malePopulation: 910202,
  femalePopulation: 910748,
  shareOfVietnamPct: 1.89,
  rankAmongEthnicGroups: 3,
  provincesPresent: 63,
  sourceLabel: 'Tổng điều tra Dân số và Nhà ở 2019 · Tổng cục Thống kê Việt Nam',
};

export const THAI_SUBGROUPS: SubgroupMeta[] = [
  {
    id: 'all',
    label: 'Tất cả nhóm Thái',
    shortLabel: 'Toàn bộ',
    description: 'Tổng hợp toàn bộ 1.820.950 người Thái thuộc các nhóm địa phương trên cả nước.',
    accentHex: '#F59E0B',
  },
  {
    id: 'thai_den',
    label: 'Thái Đen (Táy Đăm)',
    shortLabel: 'Thái Đen',
    description: 'Cư trú đậm đặc ở Sơn La, Điện Biên, Mường Lò (Yên Bái) với khăn Piêu và áo cóm truyền thống.',
    accentHex: '#E11D48',
  },
  {
    id: 'thai_trang',
    label: 'Thái Trắng (Táy Đón)',
    shortLabel: 'Thái Trắng',
    description: 'Tập trung dọc sông Đà tại Lai Châu, Mường Lay (Điện Biên), Quỳnh Nhai, Mai Châu.',
    accentHex: '#38BDF8',
  },
  {
    id: 'bac_trung_bo',
    label: 'Thái Bắc Trung Bộ',
    shortLabel: 'Xứ Thanh - Nghệ',
    description: 'Các nhóm Tày Mường (Hàng Tổng), Tày Mười, Man Thanh ở miền tây Nghệ An và Thanh Hóa.',
    accentHex: '#FB923C',
  },
  {
    id: 'di_cu',
    label: 'Cộng đồng di cư mới',
    shortLabel: 'Tây Nguyên - Nam Bộ',
    description: 'Các cộng đồng di cư từ thập niên 1990 lập nghiệp tại Tây Nguyên, Đông Nam Bộ và đô thị lớn.',
    accentHex: '#34D399',
  },
];

export const PROVINCE_THAI_DATA: ProvinceThaiData[] = [
  {
    id: 'son-la',
    name: 'Sơn La',
    region: 'Tây Bắc',
    lon: 103.91,
    lat: 21.32,
    population: 669265,
    shareOfProvincePct: 53.6,
    shareOfNationalThaiPct: 36.75,
    primarySubgroup: 'thai_den',
    subgroupBreakdown: {
      thai_den: 515000,
      thai_trang: 154265,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['Thuận Châu', 'Mường La', 'Mai Sơn', 'Yên Châu', 'Quỳnh Nhai'],
    culturalHighlight: 'Thủ phủ người Thái lớn nhất Việt Nam; nổi tiếng với nghệ thuật Xòe Thái, Hạn Khuống và chữ Thái cổ.',
    riverBasin: 'Lưu vực Sông Đà & Sông Mã',
  },
  {
    id: 'nghe-an',
    name: 'Nghệ An',
    region: 'Bắc Trung Bộ',
    lon: 104.88,
    lat: 19.15,
    population: 338559,
    shareOfProvincePct: 10.17,
    shareOfNationalThaiPct: 18.59,
    primarySubgroup: 'bac_trung_bo',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 338559,
      di_cu: 0,
    },
    keyDistricts: ['Quế Phong', 'Quỳ Châu', 'Con Cuông', 'Tương Dương', 'Quỳ Hợp'],
    culturalHighlight: 'Cộng đồng người Thái lớn thứ hai cả nước, bảo tồn chữ Thái hệ Lai Pao, hát Nhuôn, Lăm và nghề dệt thổ cẩm Hoa Tiến.',
    riverBasin: 'Lưu vực Sông Lam (Sông Cả)',
  },
  {
    id: 'thanh-hoa',
    name: 'Thanh Hóa',
    region: 'Bắc Trung Bộ',
    lon: 105.12,
    lat: 20.18,
    population: 247817,
    shareOfProvincePct: 6.81,
    shareOfNationalThaiPct: 13.61,
    primarySubgroup: 'bac_trung_bo',
    subgroupBreakdown: {
      thai_den: 18000,
      thai_trang: 0,
      bac_trung_bo: 229817,
      di_cu: 0,
    },
    keyDistricts: ['Bá Thước', 'Quan Hóa', 'Quan Sơn', 'Thường Xuân', 'Lang Chánh'],
    culturalHighlight: 'Cư trú dọc thượng nguồn sông Chu và sông Mã với lễ hội Mường Khô, Kin Chiêng Boọc Mạy và guồng nước cọn.',
    riverBasin: 'Lưu vực Sông Chu & Sông Mã',
  },
  {
    id: 'dien-bien',
    name: 'Điện Biên',
    region: 'Tây Bắc',
    lon: 103.02,
    lat: 21.39,
    population: 213714,
    shareOfProvincePct: 35.69,
    shareOfNationalThaiPct: 11.74,
    primarySubgroup: 'thai_den',
    subgroupBreakdown: {
      thai_den: 162000,
      thai_trang: 51714,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['TP. Điện Biên Phủ', 'Điện Biên', 'Tuần Giáo', 'Mường Lay', 'Mường Chà'],
    culturalHighlight: 'Vùng đất Mường Thanh (Mường Then) – cái nôi sử thi "Xống chụ xon xao" (Tiễn dặn người yêu) và lễ hội Thành Bản Phủ.',
    riverBasin: 'Lưu vực Sông Nậm Rốm & Sông Đà',
  },
  {
    id: 'lai-chau',
    name: 'Lai Châu',
    region: 'Tây Bắc',
    lon: 103.45,
    lat: 22.39,
    population: 142898,
    shareOfProvincePct: 31.05,
    shareOfNationalThaiPct: 7.85,
    primarySubgroup: 'thai_trang',
    subgroupBreakdown: {
      thai_den: 28000,
      thai_trang: 114898,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['Phong Thổ', 'Than Uyên', 'Tân Uyên', 'Mường Tè', 'Sìn Hồ'],
    culturalHighlight: 'Trung tâm của người Thái Trắng bên thượng nguồn sông Đà, nổi bật với lễ hội Nàng Han, Kin Lẩu Khẩu Mẩu và đàn tính tẩu.',
    riverBasin: 'Thượng nguồn Sông Đà & Nậm Na',
  },
  {
    id: 'yen-bai',
    name: 'Yên Bái',
    region: 'Tây Bắc',
    lon: 104.51,
    lat: 21.6,
    population: 60295,
    shareOfProvincePct: 7.34,
    shareOfNationalThaiPct: 3.31,
    primarySubgroup: 'thai_den',
    subgroupBreakdown: {
      thai_den: 54500,
      thai_trang: 5795,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['TX. Nghĩa Lộ', 'Văn Chấn', 'Mù Cang Chải'],
    culturalHighlight: 'Cánh đồng Mường Lò (Nghĩa Lộ) được xem là một trong những đất tổ cổ xưa nhất của người Thái Đen Tây Bắc, di sản Xòe Thái.',
    riverBasin: 'Lưu vực Ngòi Thia (Sông Hồng)',
  },
  {
    id: 'hoa-binh',
    name: 'Hòa Bình',
    region: 'Tây Bắc',
    lon: 105.07,
    lat: 20.66,
    population: 35480,
    shareOfProvincePct: 4.15,
    shareOfNationalThaiPct: 1.95,
    primarySubgroup: 'thai_trang',
    subgroupBreakdown: {
      thai_den: 4200,
      thai_trang: 31280,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['Mai Châu', 'Đà Bắc'],
    culturalHighlight: 'Thung lũng Mai Châu (Bản Lác, Pom Coọng) lưu giữ kiến trúc nhà sàn Thái Trắng, múa sạp và nghề dệt thổ cẩm truyền thống.',
    riverBasin: 'Hạ lưu Sông Đà & Suối Xia',
  },
  {
    id: 'dak-lak',
    name: 'Đắk Lắk',
    region: 'Tây Nguyên',
    lon: 108.15,
    lat: 12.75,
    population: 20170,
    shareOfProvincePct: 1.08,
    shareOfNationalThaiPct: 1.11,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 20170,
    },
    keyDistricts: ['Ea Súp', 'Buôn Đôn', 'Krông Bông', 'Ea Kar'],
    culturalHighlight: 'Cộng đồng người Thái lớn nhất khu vực Tây Nguyên, hình thành từ các đợt di cư kinh tế mới từ Nghệ An, Thanh Hóa và Tây Bắc.',
    riverBasin: 'Cao nguyên Đắk Lắk (Sông Sêrêpốk)',
  },
  {
    id: 'lam-dong',
    name: 'Lâm Đồng',
    region: 'Tây Nguyên',
    lon: 108.12,
    lat: 11.72,
    population: 8450,
    shareOfProvincePct: 0.65,
    shareOfNationalThaiPct: 0.46,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 8450,
    },
    keyDistricts: ['Lâm Hà', 'Đức Trọng', 'Di Linh'],
    culturalHighlight: 'Các buôn làng người Thái định cư xen canh cà phê – dâu tằm tại cao nguyên Di Linh và Lâm Hà, duy trì lễ hội Xên Bản.',
    riverBasin: 'Lưu vực Sông Đồng Nai thượng',
  },
  {
    id: 'lao-cai',
    name: 'Lào Cai',
    region: 'Tây Bắc',
    lon: 104.12,
    lat: 22.35,
    population: 7820,
    shareOfProvincePct: 1.07,
    shareOfNationalThaiPct: 0.43,
    primarySubgroup: 'thai_trang',
    subgroupBreakdown: {
      thai_den: 2100,
      thai_trang: 5720,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['Văn Bàn', 'Bảo Yên'],
    culturalHighlight: 'Cư trú dọc sườn đông dãy Hoàng Liên Sơn (Văn Bàn), giao thoa văn hóa sâu sắc với cộng đồng Tày và Mông.',
    riverBasin: 'Lưu vực Sông Hồng',
  },
  {
    id: 'ha-noi',
    name: 'Hà Nội',
    region: 'Đồng bằng Sông Hồng',
    lon: 105.84,
    lat: 21.02,
    population: 6950,
    shareOfProvincePct: 0.09,
    shareOfNationalThaiPct: 0.38,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 6950,
    },
    keyDistricts: ['Ba Vì', 'Cầu Giấy', 'Hà Đông'],
    culturalHighlight: 'Tập trung cộng đồng trí thức, sinh viên và hộ dân tộc Thái sinh sống, làm việc tại Thủ đô và khu vực Ba Vì.',
    riverBasin: 'Đồng bằng Sông Hồng',
  },
  {
    id: 'tp-hcm',
    name: 'TP. Hồ Chí Minh',
    region: 'Đông Nam Bộ',
    lon: 106.68,
    lat: 10.78,
    population: 6420,
    shareOfProvincePct: 0.07,
    shareOfNationalThaiPct: 0.35,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 6420,
    },
    keyDistricts: ['Bình Tân', 'Thủ Đức', 'Bình Chánh'],
    culturalHighlight: 'Điểm đến lao động, học tập và kết nối hội đồng hương người Thái lớn nhất khu vực phía Nam.',
    riverBasin: 'Lưu vực Sông Sài Gòn',
  },
  {
    id: 'dak-nong',
    name: 'Đắk Nông',
    region: 'Tây Nguyên',
    lon: 107.68,
    lat: 12.15,
    population: 6140,
    shareOfProvincePct: 0.99,
    shareOfNationalThaiPct: 0.34,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 6140,
    },
    keyDistricts: ['Cư Jút', 'Đắk Mil', 'Krông Nô'],
    culturalHighlight: 'Cộng đồng người Thái di cư từ Thanh Hóa – Nghệ An và Tây Bắc tập trung phát triển nông nghiệp tại nam Tây Nguyên.',
    riverBasin: 'Cao nguyên M’Nông',
  },
  {
    id: 'dong-nai',
    name: 'Đồng Nai',
    region: 'Đông Nam Bộ',
    lon: 107.18,
    lat: 11.12,
    population: 5980,
    shareOfProvincePct: 0.19,
    shareOfNationalThaiPct: 0.33,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 5980,
    },
    keyDistricts: ['Tân Phú', 'Định Quán', 'Biên Hòa'],
    culturalHighlight: 'Sinh sống tại các xã vùng nông – lâm nghiệp Tân Phú, Định Quán và các khu công nghiệp trọng điểm Đông Nam Bộ.',
    riverBasin: 'Lưu vực Sông Đồng Nai',
  },
  {
    id: 'gia-lai',
    name: 'Gia Lai',
    region: 'Tây Nguyên',
    lon: 108.15,
    lat: 13.85,
    population: 5420,
    shareOfProvincePct: 0.36,
    shareOfNationalThaiPct: 0.3,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 5420,
    },
    keyDistricts: ['Chư Prông', 'Ia Grai', 'Đức Cơ'],
    culturalHighlight: 'Cộng đồng người Thái định cư tại vùng biên giới tây Gia Lai từ thập niên 1990–2000.',
    riverBasin: 'Cao nguyên Pleiku (Sông Sê San)',
  },
  {
    id: 'binh-phuoc',
    name: 'Bình Phước',
    region: 'Đông Nam Bộ',
    lon: 106.92,
    lat: 11.75,
    population: 4850,
    shareOfProvincePct: 0.49,
    shareOfNationalThaiPct: 0.27,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 4850,
    },
    keyDistricts: ['Bù Đăng', 'Bù Gia Mập', 'Đồng Phú'],
    culturalHighlight: 'Hình thành các thôn bản người Thái xen kẽ giữa vùng rừng cao su và điều ở miền đông nam bộ.',
    riverBasin: 'Lưu vực Sông Bé',
  },
  {
    id: 'phu-tho',
    name: 'Phú Thọ',
    region: 'Đông Bắc',
    lon: 105.12,
    lat: 21.3,
    population: 3890,
    shareOfProvincePct: 0.27,
    shareOfNationalThaiPct: 0.21,
    primarySubgroup: 'thai_trang',
    subgroupBreakdown: {
      thai_den: 1200,
      thai_trang: 2690,
      bac_trung_bo: 0,
      di_cu: 0,
    },
    keyDistricts: ['Tân Sơn', 'Thanh Sơn'],
    culturalHighlight: 'Nhóm cư dân chuyển tiếp giữa vùng Thái Tây Bắc và vùng Mường Đất Tổ.',
    riverBasin: 'Lưu vực Sông Thao – Sông Đà',
  },
  {
    id: 'quang-ninh',
    name: 'Quảng Ninh',
    region: 'Đông Bắc',
    lon: 107.25,
    lat: 21.12,
    population: 3120,
    shareOfProvincePct: 0.24,
    shareOfNationalThaiPct: 0.17,
    primarySubgroup: 'di_cu',
    subgroupBreakdown: {
      thai_den: 0,
      thai_trang: 0,
      bac_trung_bo: 0,
      di_cu: 3120,
    },
    keyDistricts: ['Hạ Long', 'Cẩm Phả', 'Uông Bí'],
    culturalHighlight: 'Cộng đồng công nhân mỏ và lao động kỹ thuật người Thái di cư đến vùng mỏ Đông Bắc.',
    riverBasin: 'Duyên hải Đông Bắc',
  },
];

export const MIGRATION_CORRIDORS: MigrationCorridor[] = [
  {
    id: 'muong-lo-dien-bien',
    fromId: 'yen-bai',
    toId: 'dien-bien',
    label: 'Mường Lò → Mường Thanh',
    period: 'Thế kỷ XI – XIV',
    era: 'traditional',
    description: 'Luồng thiên di lịch sử của người Thái Đen từ cánh đồng Mường Lò tiến vào lòng chảo Điện Biên và Sơn La.',
  },
  {
    id: 'son-la-thanh-nghe',
    fromId: 'son-la',
    toId: 'nghe-an',
    label: 'Tây Bắc → Miền Tây Thanh - Nghệ',
    period: 'Thế kỷ XIV – XVII',
    era: 'traditional',
    description: 'Quá trình mở rộng địa bàn cư trú xuôi theo thung lũng sông Mã, sông Chu và thượng nguồn sông Lam.',
  },
  {
    id: 'nghe-an-dak-lak',
    fromId: 'nghe-an',
    toId: 'dak-lak',
    label: 'Nghệ An → Đắk Lắk',
    period: '1990 – 2015',
    era: 'modern',
    description: 'Dòng di cư kinh tế mới quy mô lớn nhất đưa cộng đồng người Thái Bắc Trung Bộ vào Tây Nguyên.',
  },
  {
    id: 'son-la-lam-dong',
    fromId: 'son-la',
    toId: 'lam-dong',
    label: 'Tây Bắc → Lâm Đồng & Đắk Nông',
    period: '1995 – nay',
    era: 'modern',
    description: 'Đồng bào Thái Tây Bắc di cư lập nghiệp tại các vùng kinh tế mới nam Tây Nguyên.',
  },
  {
    id: 'thanh-hoa-dong-nam-bo',
    fromId: 'thanh-hoa',
    toId: 'tp-hcm',
    label: 'Thanh - Nghệ → Đông Nam Bộ',
    period: '2000 – nay',
    era: 'modern',
    description: 'Xu hướng dịch chuyển lao động, học tập vào TP. Hồ Chí Minh, Đồng Nai và Bình Phước.',
  },
];

export function formatPopulationVi(n: number): string {
  return n.toLocaleString('vi-VN');
}

export function getPopulationForSubgroup(
  province: ProvinceThaiData,
  subgroup: ThaiSubgroupId,
): number {
  if (subgroup === 'all') return province.population;
  return province.subgroupBreakdown[subgroup] ?? 0;
}
