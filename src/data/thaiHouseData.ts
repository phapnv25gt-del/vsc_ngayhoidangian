export type HouseZoneId =
  | 'overview'
  | 'stairs'
  | 'living'
  | 'hearth'
  | 'loom'
  | 'altar'
  | 'roof'
  | 'waterwheel';

export interface HouseTourZone {
  id: HouseZoneId;
  label: string;
  thaiName: string;
  category: string;
  description: string;
  details: string;
  materialsUsed: string;
  architectureNote: string;
  culturalMeaning: string;
  interactPos?: [number, number, number];
  interactRadius?: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  /** Whether looking inside the house (automatically recommends cutaway or close view) */
  isInterior: boolean;
}

export const HOUSE_TOUR_ZONES: HouseTourZone[] = [
  {
    id: 'overview',
    label: 'Toàn cảnh nhà sàn',
    thaiName: 'Hươn Hán',
    category: 'Tổng thể kiến trúc',
    description:
      'Ngôi nhà sàn truyền thống của người Thái Đen Tây Bắc, dựng trên 16 cột gỗ kê đá tảng tự nhiên bên suối, hướng lưng tựa núi và mặt nhìn ra thung lũng.',
    details: 'Kết cấu 3 gian 2 chái · Sàn cao 1,85 m · Chống ẩm và thú dữ',
    materialsUsed: 'Gỗ chò chỉ, gỗ nghiến, tre mai đan phên, đá tảng suối.',
    architectureNote:
      'Hệ khung 4 hàng cột dọc x 4 hàng cột ngang liên kết bằng mộng gỗ và quá giang, không gian dưới gầm sàn để nông cụ và củi khô.',
    culturalMeaning:
      'Thể hiện triết lý sống hài hòa với núi rừng ("tựa sơn, hướng thủy"), gắn kết đại gia đình nhiều thế hệ dưới một mái nhà.',
    cameraPos: [11.5, 6.2, 12.2],
    cameraTarget: [0, 2.2, 0],
    isInterior: false,
  },
  {
    id: 'roof',
    label: 'Mái 4 dốc & Khau cút',
    thaiName: 'Khau Cút',
    category: 'Biểu tượng dòng tộc',
    description:
      'Mái nhà sàn 4 mái dốc xòe rộng che hiên kết hợp hai tam giác đầu hồi thông gió; hai đầu nóc vươn cặp gỗ khắc chéo "Khau cút" biểu trưng cho dòng tộc và sự trường tồn.',
    details: 'Mái 4 dốc giật cấp · Lam gió đầu hồi · Biểu tượng Khau cút',
    materialsUsed: 'Cỏ tranh đan dày, khung kèo gãy khúc bằng gỗ rừng, tre buộc lạt.',
    architectureNote:
      'Phần mái trên 2 dốc tạo khoảng tam giác đầu hồi giúp thoát khói bếp tự nhiên, phần mái dưới 4 dốc che chắn mưa nắng cho toàn bộ sàn và cầu thang.',
    culturalMeaning:
      'Khau cút mô phỏng cặp sừng trâu và chồi rau dớn vươn lên trời xanh, là dấu hiệu thiêng liêng khẳng định gia thế và tín ngưỡng thờ tổ tiên của người Thái Đen.',
    interactPos: [4.95, 0, 0.4],
    interactRadius: 2.6,
    cameraPos: [7.2, 8.2, 8.6],
    cameraTarget: [0, 5.5, 0],
    isInterior: false,
  },
  {
    id: 'stairs',
    label: 'Cầu thang 9 bậc & Chum nước',
    thaiName: 'Tang Chản',
    category: 'Lối lên sàn & Nghi lễ',
    description:
      'Cầu thang gỗ luôn làm số bậc lẻ (7 hoặc 9 bậc theo quan niệm sinh sôi). Chân cầu thang đặt chum nước và gáo dừa để khách rửa chân sạch sẽ trước khi bước lên sàn.',
    details: '9 bậc gỗ lẻ · Tay vịn gỗ · Chum gốm nước rửa chân',
    materialsUsed: 'Thang gỗ nguyên khối ghép mộng, chum đất nung men nâu kê phiến đá.',
    architectureNote:
      'Đặt lệch về phía hiên phải (chạn phơi) dẫn thẳng vào cửa chính gian ngoài, độ dốc vừa phải thuận tiện cho cả người già và trẻ nhỏ.',
    culturalMeaning:
      'Số bậc lẻ tượng trưng cho sự phát triển không ngừng ("sinh"). Rửa chân ở chum nước trước khi lên nhà là phép lịch sự tôn kính gia chủ và thần linh trong nhà.',
    interactPos: [2.45, 0, 5.25],
    interactRadius: 2.3,
    cameraPos: [6.2, 2.8, 7.4],
    cameraTarget: [2.8, 1.4, 3.1],
    isInterior: false,
  },
  {
    id: 'living',
    label: 'Gian tiếp khách & Mâm rượu cần',
    thaiName: 'Khẩu Pút & Chum Cần',
    category: 'Sinh hoạt cộng đồng',
    description:
      'Không gian thoáng giữa sàn trải chiếu cói và đệm bông lau, đặt mâm mây đan cùng ếp khẩu đựng xôi nếp nương, chum rượu cần ống trúc cong và đàn Tính tẩu bên cột cái.',
    details: 'Mâm mây · Ếp khẩu · Chum rượu cần · Đàn Tính tẩu & Khèn bè',
    materialsUsed: 'Chiếu cói dệt tay, đệm bông gòn vải chàm, mây tre đan, chum sành ủ men lá.',
    architectureNote:
      'Nằm tại gian ngoài rộng thoáng hướng ra cửa sổ chống và hiên nhà để đón gió mát và ánh sáng tự nhiên khi đón khách quý.',
    culturalMeaning:
      'Nơi diễn ra các buổi tiếp khách, hát Xòe, giao duyên, uống chung cần rượu và đánh đàn Tính tẩu trong các dịp lễ Tết, mừng nhà mới.',
    interactPos: [0.85, 1.9, 0.75],
    interactRadius: 2.15,
    cameraPos: [2.6, 3.55, 3.6],
    cameraTarget: [0.3, 2.4, 0.3],
    isInterior: true,
  },
  {
    id: 'hearth',
    label: 'Bếp lửa Tạo phày & Chõ xôi',
    thaiName: 'Tạo Phày',
    category: 'Trái tim ngôi nhà',
    description:
      'Bếp lửa giữ ấm quanh năm trong khung gỗ nện đất sét, đặt kiềng sắt ba chân và chõ gỗ đồ xôi. Phía trên treo giàn hong (gác bếp) để sấy khô thịt trâu, ngô và hạt giống.',
    details: 'Bếp đất nện · Kiềng 3 chân · Chõ xôi · Giàn hong gác bếp',
    materialsUsed: 'Khung gỗ dày lót tro và đất sét nện cách nhiệt, kiềng sắt rèn, chõ gỗ khoét thân cây.',
    architectureNote:
      'Đặt ở gian giữa hơi lùi về vách sau để khói bếp bốc lên qua giàn hong và thoát ra lỗ thông gió trên hai đầu hồi mái nhà, đồng thời giúp bảo quản kèo gỗ khỏi mối mọt.',
    culturalMeaning:
      'Bếp Tạo phày được coi là linh hồn giữ hơi ấm gia đình, nơi người Thái chế biến xôi nếp nương, thịt trâu gác bếp và quây quần kể chuyện bản mường.',
    interactPos: [-1.55, 1.9, -0.35],
    interactRadius: 2.25,
    cameraPos: [-0.8, 3.65, 3.3],
    cameraTarget: [-1.7, 2.4, -0.35],
    isInterior: true,
  },
  {
    id: 'loom',
    label: 'Khung cửi dệt thổ cẩm',
    thaiName: 'Kì Dệt & Khăn Piêu',
    category: 'Thủ công mỹ nghệ',
    description:
      'Đặt cạnh cửa sổ chống mở ra ánh sáng tự nhiên, nơi phụ nữ Thái dệt vải chàm, thổ cẩm hoa văn hình quả trám và thêu chiếc khăn Piêu truyền thống bằng chỉ ngũ sắc.',
    details: 'Khung cửi gỗ · Sợi nhuộm chàm · Vải thổ cẩm & Khăn Piêu',
    materialsUsed: 'Khung cửi gỗ bào nhẵn, sợi bông tự trồng nhuộm lá chàm, củ nâu, nghệ và chỉ màu.',
    architectureNote:
      'Bố trí gọn bên gian phụ gần cửa đón sáng, phần chân khung gắn cố định giúp thao tác đạp go dệt nhịp nhàng trên mặt sàn gỗ.',
    culturalMeaning:
      'Nghề dệt thổ cẩm và thêu khăn Piêu là thước đo sự khéo léo, cần cù của người phụ nữ Thái; khăn Piêu còn là tín vật trao duyên thiêng liêng.',
    interactPos: [2.55, 1.9, -1.25],
    interactRadius: 2.2,
    cameraPos: [1.5, 3.45, -1.6],
    cameraTarget: [2.4, 2.6, -1.35],
    isInterior: true,
  },
  {
    id: 'altar',
    label: 'Bàn thờ Tổ tiên (Phi hươn)',
    thaiName: 'Hóng Phi Hươn',
    category: 'Tín ngưỡng truyền thống',
    description:
      'Đặt trang trọng tại gian trong sát cột cái phía vách kín, nơi gia chủ thờ cúng tổ tiên, giữ gìn nề nếp gia phong và thực hiện nghi lễ Xên bản, Xên mường.',
    details: 'Gian thiêng cột cái · Bát hương gốm · Dải vải thổ cẩm thờ',
    materialsUsed: 'Kệ gỗ đặt cao ngang tầm ngực trên vách kín, bát hương gốm mộc, dải vải thổ cẩm đỏ-vàng.',
    architectureNote:
      'Luôn quay mặt về hướng cửa chính hoặc hướng tốt của gia chủ, nằm trong khu vực yên tĩnh và trang nghiêm nhất bên trong nhà sàn.',
    culturalMeaning:
      'Thể hiện đạo lý uống nước nhớ nguồn; theo tín ngưỡng người Thái, linh hồn tổ tiên ("Phi hươn") luôn ngự trị và che chở cho con cháu bình an, mùa màng bội thu.',
    interactPos: [-2.75, 1.9, -1.75],
    interactRadius: 2.3,
    cameraPos: [-0.6, 3.7, 1.1],
    cameraTarget: [-2.8, 3.15, -1.7],
    isInterior: true,
  },
  {
    id: 'waterwheel',
    label: 'Cọn nước & Cối giã gạo',
    thaiName: 'Cọn Nước Tây Bắc',
    category: 'Sân vườn & Thủy lợi',
    description:
      'Bên dòng suối trước nhà dựng guồng cọn nước bằng tre dẫn nước tưới ruộng bậc thang; dưới gầm sàn là cối giã gạo truyền thống và bồ đựng thóc.',
    details: 'Guồng tre 8 cánh · Máng dẫn nước · Cối giã gạo gầm sàn',
    materialsUsed: 'Tre nứa già dẻo dai, ống bương múc nước buộc nghiêng, máng bương dẫn dòng và cối gỗ khoét.',
    architectureNote:
      'Bánh xe cọn nước tận dụng hoàn toàn sức nước dòng suối để quay liên tục ngày đêm, múc nước lên cao qua máng tre về sân và ruộng.',
    culturalMeaning:
      'Minh chứng cho tri thức bản địa tài hoa của người Thái trong việc trị thủy, làm nông nghiệp lúa nước thung lũng bền vững.',
    interactPos: [-4.35, 0, 4.2],
    interactRadius: 2.75,
    cameraPos: [-6.8, 3.6, 8.6],
    cameraTarget: [-5.4, 1.3, 4.2],
    isInterior: false,
  },
];
