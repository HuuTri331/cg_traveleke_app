'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/services/api/client';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Star,
  MapPin,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Maximize2,
  Users,
  ShieldCheck,
  Clock,
  Eye,
} from 'lucide-react';
import {
  IconReceptionistBell,
  IconPrimeLocation,
  IconCustomerCare,
  IconExpressCheckIn,
  IconHotelSecurity,
  IconHotelPlusPerks,
  IconRoyalBed,
  IconPanoramaBalcony,
  IconMarbleJacuzzi,
  IconSmartRoomControl,
  IconMinibarChampagne,
  IconSoundproofLuxury,
} from './GoldenLuxuryIcons';

const BACKEND_DOMAIN = 'http://localhost:3001';

export interface HotelStrengthItem {
  id: string;
  badge: string;
  shortTitle: string;
  fullTitle: string;
  subtitle: string;
  rating: string;
  metricValue: string;
  metricLabel: string;
  description: string;
  plusPoints: string[];
  mainPhoto: string;
  galleryPhotos: {
    url: string;
    caption: string;
    tag: string;
  }[];
  icon: React.ComponentType<{ className?: string }>;
}

export interface RoomHighlightCardItem {
  num: string;
  id: string;
  title: string;
  shortDesc: string;
  detailHeadline: string;
  detailDesc: string;
  specs: { label: string; value: string }[];
  inRoomHighlights: string[];
  showcaseImage: string;
  secondaryImage: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const HOTEL_STRENGTHS_GALLERY: HotelStrengthItem[] = [
  {
    id: 'receptionist',
    badge: 'ĐIỂM MẠNH 01 • LỄ TÂN & ĐÓN TIẾP',
    shortTitle: 'Lễ tân tận tâm',
    fullTitle: 'Phục Vụ Của Nhân Viên Lễ Tân Chuyên Nghiệp & Nồng Hậu 24/7',
    subtitle: 'Nụ cười hiếu khách chuẩn 5 sao ngay từ khoảnh khắc đầu tiên đặt chân tới sảnh',
    rating: '4.98 / 5.0',
    metricValue: '< 60 giây',
    metricLabel: 'Thời gian phản hồi tại quầy Lễ tân',
    description:
      'Đội ngũ lễ tân và đại sứ sảnh (Lobby Ambassador) được đào tạo theo chuẩn mực khách sạn 5 sao quốc tế, thông thạo đa ngôn ngữ, luôn chủ động cúi chào, dâng trà thảo mộc chào mừng và khăn lạnh ngay khi quý khách vừa bước xuống xe.',
    plusPoints: [
      'Đón tiếp nồng hậu 24/7 với trà chào mừng (Welcome Tea) & khăn lạnh ướp hương sả chanh',
      'Đội ngũ lễ tân thông thạo Tiếng Việt, Anh, Nhật, Hàn, Trung hỗ trợ tận tình',
      'Bellman chủ động mở cửa xe và vận chuyển hành lý lên tận phòng nghỉ',
      'Tư vấn lịch trình tham quan, đặt bàn nhà hàng & phương tiện di chuyển miễn phí',
    ],
    mainPhoto:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=85',
    galleryPhotos: [
      {
        url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=85',
        caption: 'Nhân viên lễ tân đón tiếp nồng hậu & trao thẻ phòng VIP',
        tag: 'Lễ tân 24/7',
      },
      {
        url: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=85',
        caption: 'Đại sảnh (Grand Lobby) sang trọng ngập tràn ánh sáng tự nhiên',
        tag: 'Grand Lobby',
      },
      {
        url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=85',
        caption: 'Dịch vụ Bellman & Concierge chăm sóc hành lý tận cửa phòng',
        tag: 'Concierge',
      },
    ],
    icon: IconReceptionistBell,
  },
  {
    id: 'location',
    badge: 'ĐIỂM MẠNH 02 • VỊ TRÍ KIM CƯƠNG',
    shortTitle: 'Vị trí đắc địa',
    fullTitle: 'Vị Trí Đắc Địa Ngay Trung Tâm & Bờ Biển Đẹp Nhất Thành Phố',
    subtitle: 'Tọa độ vàng kết nối hoàn hảo giữa thiên nhiên biển xanh và nhịp sống giải trí',
    rating: '4.96 / 5.0',
    metricValue: '2 Phút',
    metricLabel: 'Đi bộ ra bãi biển & quảng trường trung tâm',
    description:
      'Sở hữu vị trí đắc địa bậc nhất với mặt tiền hướng thẳng ra vịnh biển xanh ngọc bích và lưng tựa trục đại lộ trung tâm sầm uất. Du khách dễ dàng tản bộ ra bãi biển riêng hoặc di chuyển tới các danh thắng, khu ẩm thực chỉ trong vài phút.',
    plusPoints: [
      'Tọa lạc ngay trục đường ven biển đẹp nhất & trung tâm văn hóa - ẩm thực',
      '100% tầm nhìn thoáng đãng không bị che chắn, ôm trọn bình minh và hoàng hôn',
      'Chỉ 15–20 phút di chuyển thẳng từ Sân bay Quốc tế qua đại lộ ven biển',
      'Bãi đỗ xe ngầm rộng rãi miễn phí có trạm sạc xe điện thông minh 24/7',
    ],
    mainPhoto:
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=85',
    galleryPhotos: [
      {
        url: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=85',
        caption: 'Toàn cảnh vị trí khách sạn sát bờ biển nhìn từ trên cao',
        tag: 'Sát biển 50m',
      },
      {
        url: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=85',
        caption: 'Lối đi bộ riêng dẫn thẳng ra bãi cát trắng mịn và hồ bơi vô cực',
        tag: 'Bãi biển riêng',
      },
      {
        url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=85',
        caption: 'Tầm nhìn toàn cảnh đại lộ trung tâm lung linh ánh đèn về đêm',
        tag: 'Trung tâm phố',
      },
    ],
    icon: IconPrimeLocation,
  },
  {
    id: 'customer-care',
    badge: 'ĐIỂM MẠNH 03 • CHĂM SÓC KHÁCH HÀNG',
    shortTitle: 'Chăm sóc khách hàng',
    fullTitle: 'Dịch Vụ Chăm Sóc Khách Hàng & Quản Gia Tận Tâm 1-1 Suốt Kỳ Nghỉ',
    subtitle: 'Cá nhân hóa từng chi tiết nhỏ nhất để mỗi vị khách đều là một thượng khách',
    rating: '4.99 / 5.0',
    metricValue: '24/7 VIP',
    metricLabel: 'Quản gia & CSKH đồng hành trực tiếp',
    description:
      'Không chỉ dừng lại ở dịch vụ lưu trú, bộ phận Guest Relations & Quản gia (Personal Butler) luôn theo sát và chăm sóc từng nhu cầu nhỏ nhất: từ việc chuẩn bị loại gối ngủ yêu thích, thực đơn ăn kiêng riêng cho tới trang trí phòng kỷ niệm bất ngờ.',
    plusPoints: [
      'Kênh hỗ trợ CSKH 1-1 qua điện thoại nội bộ & Zalo/WhatsApp phản hồi tức thì 24/7',
      'Miễn phí setup hoa tươi, nến & bánh kem cho khách có sinh nhật hoặc kỷ niệm ngày cưới',
      'Dịch vụ Turndown Service mỗi tối: dọn giường êm, đặt sô-cô-la & trà hoa cúc chúc ngủ ngon',
      'Chăm sóc đặc biệt cho gia đình có trẻ nhỏ (nôi em bé, xe đẩy, thực đơn dinh dưỡng)',
    ],
    mainPhoto:
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1400&q=85',
    galleryPhotos: [
      {
        url: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=900&q=85',
        caption: 'Phục vụ trà chiều và trái cây tươi tận không gian nghỉ dưỡng riêng',
        tag: 'Butler 1-1',
      },
      {
        url: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=900&q=85',
        caption: 'Chuẩn bị không gian phòng kỷ niệm lãng mạn theo yêu cầu riêng',
        tag: 'Cá nhân hóa',
      },
      {
        url: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=85',
        caption: 'Dịch vụ Turndown chỉnh trang phòng ngủ êm ái mỗi buổi tối',
        tag: 'Turndown 5 Sao',
      },
    ],
    icon: IconCustomerCare,
  },
  {
    id: 'checkin-checkout',
    badge: 'ĐIỂM MẠNH 04 • HỖ TRỢ CHECK-IN / CHECK-OUT',
    shortTitle: 'Hỗ trợ Check-in/out',
    fullTitle: 'Dịch Vụ Hỗ Trợ Check-in & Check-out Siêu Tốc, Linh Hoạt Không Chờ Đợi',
    subtitle: 'Quy trình nhận - trả phòng thông minh trong 90 giây cùng chính sách giờ giấc ưu việt',
    rating: '4.95 / 5.0',
    metricValue: '90 Giây',
    metricLabel: 'Hoàn tất thủ tục Express Check-in / Out',
    description:
      'Loại bỏ hoàn toàn sự mệt mỏi khi phải xếp hàng chờ đợi sau chuyến bay dài. Khách sạn triển khai quầy Express Check-in riêng biệt, hỗ trợ nhận phòng trực tiếp tại ghế sofa VIP Lounge và chính sách nhận sớm / trả muộn linh hoạt.',
    plusPoints: [
      'Thủ tục Express Check-in chỉ 90 giây bằng mã QR đặt phòng Traveleke',
      'Hỗ trợ Early Check-in (nhận phòng sớm) & Late Check-out (trả phòng muộn) linh hoạt',
      'Check-out 1 chạm (One-Touch Express Check-out): trả thẻ từ và di chuyển ngay không cần chờ kiểm phòng',
      'Miễn phí gửi hành lý có bảo vệ & sử dụng phòng tắm tráng, Lounge chờ sau khi đã Check-out',
    ],
    mainPhoto:
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1400&q=85',
    galleryPhotos: [
      {
        url: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=85',
        caption: 'Sảnh VIP Lounge êm ái nơi du khách ngồi thưởng trà trong lúc nhận thẻ phòng',
        tag: 'VIP Check-in',
      },
      {
        url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=85',
        caption: 'Phòng nghỉ luôn được khử khuẩn tia UV và sẵn sàng đón khách sớm',
        tag: 'Sẵn sàng 100%',
      },
      {
        url: 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?auto=format&fit=crop&w=900&q=85',
        caption: 'Hỗ trợ giữ hành lý và xe đưa đón sân bay ngay sau khi Check-out',
        tag: 'Late Check-out',
      },
    ],
    icon: IconExpressCheckIn,
  },
  {
    id: 'security-privacy',
    badge: 'ĐIỂM MẠNH 05 • AN NINH & RIÊNG TƯ',
    shortTitle: 'An ninh & Riêng tư',
    fullTitle: 'Hệ Thống An Ninh Đa Lớp 24/24 & Không Gian Nghỉ Dưỡng Riêng Tư Tuyệt Đối',
    subtitle: 'Sự an tâm trọn vẹn cho gia đình, doanh nhân và các kỳ nghỉ dưỡng cao cấp',
    rating: '4.99 / 5.0',
    metricValue: '100%',
    metricLabel: 'Kiểm soát thẻ từ phân tầng thang máy',
    description:
      'Mỗi tầng lưu trú chỉ có thể tiếp cận bằng thẻ từ phòng đã mã hóa riêng. Đội ngũ an ninh chuyên nghiệp trực 24/24 cùng hệ thống báo cháy, y tế nội khu tiêu chuẩn quốc tế đảm bảo kỳ nghỉ của quý khách an toàn tuyệt đối.',
    plusPoints: [
      'Thang máy tốc độ cao kiểm soát thẻ từ phân tầng — chỉ khách lưu trú mới lên được tầng phòng',
      'Đội ngũ an ninh tuần tra 24/24 và nhân viên cứu hộ túc trực tại hồ bơi & bãi biển',
      'Khóa cửa từ thông minh 2 lớp chốt trong kết hợp két sắt điện tử sinh trắc học tại phòng',
      'Bảo mật 100% danh tính và thông tin lưu trú của khách hàng VIP',
    ],
    mainPhoto:
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1400&q=85',
    galleryPhotos: [
      {
        url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=85',
        caption: 'Khuôn viên khách sạn khép kín, an ninh tuần tra 24/24 chuyên nghiệp',
        tag: 'An ninh 24/7',
      },
      {
        url: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=85',
        caption: 'Hành lang và không gian phòng nghỉ yên tĩnh, riêng tư tuyệt đối',
        tag: 'Riêng tư 5 sao',
      },
      {
        url: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=900&q=85',
        caption: 'Đội ngũ cứu hộ và y tế túc trực thường xuyên tại khu vực bể bơi',
        tag: 'An toàn tuyệt đối',
      },
    ],
    icon: IconHotelSecurity,
  },
  {
    id: 'hotel-plus-perks',
    badge: 'ĐIỂM MẠNH 06 • ĐIỂM CỘNG ĐẶC QUYỀN',
    shortTitle: 'Điểm cộng đặc quyền',
    fullTitle: 'Chuỗi Điểm Cộng Giá Trị Gia Tăng Miễn Phí Mà Khách Sạn Đem Lại',
    subtitle: 'Hàng loạt tiện ích miễn phí đi kèm giúp nâng tầm giá trị vượt xa chi phí đặt phòng',
    rating: '4.97 / 5.0',
    metricValue: '12+ Đặc quyền',
    metricLabel: 'Tiện ích miễn phí bao gồm trong giá phòng',
    description:
      'Khi đặt phòng tại hệ thống khách sạn chuẩn 5 sao trên Traveleke, du khách được tận hưởng trọn gói hàng loạt đặc quyền giá trị cao hoàn toàn miễn phí — từ buffet sáng quốc tế hơn 80 món đến hồ bơi vô cực, phòng GYM Technogym và xông hơi đá muối.',
    plusPoints: [
      'Miễn phí Buffet sáng quốc tế thượng hạng & Trà chiều thư giãn tại sảnh Lounge',
      'Miễn phí sử dụng Bể bơi vô cực nước ấm, Phòng GYM Technogym & Khu xông hơi Sauna',
      'Ưu tiên nâng hạng phòng miễn phí (Complimentary Room Upgrade) khi còn phòng trống',
      'Miễn phí xe đạp dạo phố biển, Khu vui chơi trẻ em (Kids Club) & Wifi 6 tốc độ cao',
    ],
    mainPhoto:
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1400&q=85',
    galleryPhotos: [
      {
        url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=900&q=85',
        caption: 'Miễn phí sử dụng khu vực thư giãn Jacuzzi, Sauna & Hồ bơi vô cực',
        tag: 'Miễn phí 100%',
      },
      {
        url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=85',
        caption: 'Buffet sáng hơn 80 món Á - Âu đã bao gồm trong hạng phòng nghỉ',
        tag: 'Buffet Sáng 5 Sao',
      },
      {
        url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=85',
        caption: 'Phòng tập GYM Technogym mở cửa 24/7 dành riêng cho khách lưu trú',
        tag: 'GYM 24/7',
      },
    ],
    icon: IconHotelPlusPerks,
  },
];
export const ROOM_QUALITY_HIGHLIGHTS: RoomHighlightCardItem[] = [
  {
    num: '01',
    id: 'royal-bedding',
    title: 'Giường Ngủ Hoàng Gia',
    shortDesc:
      'Đệm lò xo túi độc lập chuẩn 5 sao, ga lụa cotton Ai Cập 600 sợi và menu gối thảo dược nâng niu giấc ngủ sâu.',
    detailHeadline: 'Giấc Ngủ Thượng Lưu Trên Đệm Lò Xo Túi Độc Lập & Lụa Cotton Ai Cập 600 Sợi',
    detailDesc:
      'Điểm nhấn trung tâm của mỗi căn phòng là chiếc giường King-size bề thế sử dụng đệm lò xo túi độc lập ортопед chuẩn khách sạn 5 sao quốc tế, phủ lớp Topper lông vũ mềm mại và bộ chăn ga dệt từ 100% sợi cotton Ai Cập thoáng khí tuyệt đối.',
    specs: [
      { label: 'Mật độ sợi vải', value: '600 Thread Count' },
      { label: 'Kích thước giường', value: 'Super King 2.2m × 2.0m' },
      { label: 'Menu gối ngủ', value: '5 Loại (Lông vũ, Trà xanh, Kiều mạch...)' },
    ],
    inRoomHighlights: [
      'Đệm lò xo túi độc lập chống rung lắc hoàn toàn khi người nằm cạnh xoay trở',
      'Menu 5 loại gối ngủ cá nhân hóa theo độ cao cổ vai gáy của từng vị khách',
      'Đèn đọc sách đầu giường ánh sáng ấm 2700K chống mỏi mắt & cổng sạc nhanh USB-C',
      'Dịch vụ xịt tinh dầu oải hương (Lavender Sleep Mist) miễn phí mỗi buổi tối',
    ],
    showcaseImage:
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1400&q=85',
    secondaryImage:
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=85',
    icon: IconRoyalBed,
  },
  {
    num: '02',
    id: 'panorama-balcony',
    title: 'Ban Công Panorama',
    shortDesc:
      'Cửa kính kịch trần mở ra ban công riêng ngập tràn nắng gió, ôm trọn bình minh trên biển và toàn cảnh thành phố.',
    detailHeadline: 'Tầm Nhìn Panorama 180° Không Giới Hạn Từ Ban Công Riêng Tư Trong Phòng',
    detailDesc:
      'Mỗi phòng nghỉ đều sở hữu hệ cửa kính Full-height từ sàn tới trần kết nối trực tiếp ra ban công riêng rộng rãi, nơi bố trí bàn trà đôi và ghế tắm nắng để quý khách thưởng thức cà phê sáng trước biển xanh mênh mông.',
    specs: [
      { label: 'Góc nhìn', value: '180° Ocean / City Panorama' },
      { label: 'Diện tích ban công', value: '8m² – 18m² riêng biệt' },
      { label: 'Kính chắn', value: 'Kính cường lực Low-E chống tia UV 99%' },
    ],
    inRoomHighlights: [
      'Cửa kính kịch trần mở rộng tối đa đưa ánh sáng tự nhiên và gió biển vào từng góc phòng',
      'Bộ sofa mây đan thủ công & bàn trà chiều riêng ngay ngoài ban công',
      'Lan can kính cường lực trong suốt giúp tầm nhìn không bị chia cắt khi nằm trên giường',
      'Rèm voan lụa 2 lớp đóng mở tự động bằng điều khiển từ xa ngay đầu giường',
    ],
    showcaseImage:
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=85',
    secondaryImage:
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=900&q=85',
    icon: IconPanoramaBalcony,
  },
  {
    num: '03',
    id: 'marble-bathroom',
    title: 'Phòng Tắm Cẩm Thạch',
    shortDesc:
      'Bồn tắm ngâm Jacuzzi đá Marble tự nhiên, vòi sen mưa nhiệt đới và bộ mỹ phẩm thảo mộc hữu cơ chuẩn spa.',
    detailHeadline: 'Ốc Đảo Thư Giãn Với Bồn Ngâm Jacuzzi Hướng Biển & Đá Cẩm Thạch Ý',
    detailDesc:
      'Phòng tắm được thiết kế như một phòng Spa thu nhỏ ốp đá cẩm thạch trắng vân mây tự nhiên, trang bị bồn tắm nằm độc lập đặt cạnh khung cửa kính lớn cùng buồng tắm đứng vòi sen mưa nhiệt đới áp lực cao.',
    specs: [
      { label: 'Bồn tắm', value: 'Freestanding Jacuzzi / Soaking Tub' },
      { label: 'Mỹ phẩm tắm', value: 'Organic Botanical 100% Thiên nhiên' },
      { label: 'Tiện nghi', value: 'Gương LED chống mờ & Sấy tóc Ion âm' },
    ],
    inRoomHighlights: [
      'Bồn tắm ngâm Jacuzzi sục khí thư giãn cơ bắp kèm muối tắm thảo dược miễn phí',
      'Hệ thống vòi sen mưa nhiệt đới (Rain Shower) giữ nhiệt độ nước ổn định tức thì',
      'Khăn tắm bông sợi tre siêu mềm được ủ ấm và áo choàng tắm lụa Waffle cao cấp',
      'Vách kính thông minh chuyển đổi chế độ trong suốt / mờ đục chỉ bằng 1 công tắc',
    ],
    showcaseImage:
      'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1400&q=85',
    secondaryImage:
      'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=900&q=85',
    icon: IconMarbleJacuzzi,
  },
  {
    num: '04',
    id: 'smart-room-tech',
    title: 'Công Nghệ Smart Room',
    shortDesc:
      'Điều khiển kịch bản ánh sáng, rèm cửa tự động, nhiệt độ điều hòa và Smart TV 4K 65 inch chỉ bằng một chạm.',
    detailHeadline: 'Hệ Sinh Thái Phòng Thông Minh 1 Chạm & Giải Trí Chuẩn Rạp Chiếu Phim Tại Phòng',
    detailDesc:
      'Toàn bộ tiện nghi điện tử trong phòng được đồng bộ hóa qua bảng điều khiển cảm ứng thông minh đặt ngay đầu giường. Quý khách có thể chuyển đổi kịch bản ánh sáng (Relax, Reading, Romance, Sleep) hoặc đóng mở rèm cửa chỉ với một thao tác chạm.',
    specs: [
      { label: 'Màn hình giải trí', value: 'Smart OLED TV 4K 65" xoay 180°' },
      { label: 'Âm thanh', value: 'Loa Bluetooth Bose / Marshall trong phòng' },
      { label: 'Kết nối', value: 'Wifi 6 Riêng biệt từng phòng (300 Mbps)' },
    ],
    inRoomHighlights: [
      'Bảng điều khiển Master Switch đầu giường tắt/bật toàn bộ đèn và rèm tự động',
      'Smart TV 4K 65 inch tích hợp sẵn Netflix, YouTube Premium & trình chiếu AirPlay/Chromecast',
      'Điều hòa trung tâm Inverter vận hành siêu êm (< 18dB) duy trì độ ẩm cân bằng cho da',
      'Két sắt điện tử thông minh vừa vặn Laptop 16 inch kèm ổ cắm sạc đa năng quốc tế',
    ],
    showcaseImage:
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1400&q=85',
    secondaryImage:
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=85',
    icon: IconSmartRoomControl,
  },
  {
    num: '05',
    id: 'minibar-lounge',
    title: 'Minibar & Trà Thượng Hạng',
    shortDesc:
      'Quầy Minibar đầy ắp rượu vang tuyển chọn, máy pha cà phê viên nén Nespresso và trà hoa tươi mỗi ngày.',
    detailHeadline: 'Góc Thưởng Thức Đồ Uống Tinh Tế Ngay Trong Phòng Với Máy Pha Espresso & Tủ Rượu Vang',
    detailDesc:
      'Mỗi phòng nghỉ đều được trang bị quầy Private Bar sang trọng với máy pha cà phê viên nén Nespresso, ấm đun siêu tốc kiểm soát nhiệt độ, bộ ấm tách sứ xương cao cấp cùng khay trà thảo mộc, hạt dinh dưỡng và rượu vang nhập khẩu.',
    specs: [
      { label: 'Cà phê tại phòng', value: 'Máy pha viên nén Nespresso miễn phí' },
      { label: 'Trà & Nước suối', value: 'Trà Ô Long, Hoa Cúc & 4 chai nước/ngày' },
      { label: 'Tủ lạnh Minibar', value: 'Tủ làm mát không tiếng ồn 0dB' },
    ],
    inRoomHighlights: [
      'Miễn phí 100% viên nén cà phê Espresso, trà thảo mộc cao cấp và nước khoáng đóng chai mỗi ngày',
      'Tủ rượu vang mini bảo quản ở nhiệt độ tiêu chuẩn 14°C kèm bộ ly pha lê Riedel',
      'Giỏ trái cây nhiệt đới tươi ngon và bánh Macaron chào mừng ngày đầu nhận phòng',
      'Dịch vụ gọi đồ ăn đêm In-Room Dining 24/7 phục vụ tận bàn ăn riêng trong phòng',
    ],
    showcaseImage:
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1400&q=85',
    secondaryImage:
      'https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&w=900&q=85',
    icon: IconMinibarChampagne,
  },
  {
    num: '06',
    id: 'soundproof-air',
    title: 'Cách Âm & Khí Tươi 5 Sao',
    shortDesc:
      'Hệ kính hộp 3 lớp cách âm tuyệt đối kết hợp công nghệ cấp khí tươi lọc bụi mịn HEPA giúp giấc ngủ trong lành.',
    detailHeadline: 'Không Gian Tĩnh Lặng Tuyệt Đối & Bầu Không Khí Tinh Khiết Chuẩn Resort Sinh Thái',
    detailDesc:
      'Chất lượng phòng nghỉ đỉnh cao nằm ở những giá trị vô hình: tường cách âm đa lớp, cửa gỗ chống cháy có gioăng giảm chấn và hệ thống kính hộp 3 lớp hút chân không giúp tách biệt hoàn toàn tiếng ồn bên ngoài.',
    specs: [
      { label: 'Chuẩn cách âm', value: 'STC 55+ (Triệt tiêu 98% tiếng ồn)' },
      { label: 'Lọc không khí', value: 'Màng lọc HEPA H13 + Ion âm tự nhiên' },
      { label: 'Vật liệu nội thất', value: 'Gỗ Óc Chó (Walnut) & Đá tự nhiên' },
    ],
    inRoomHighlights: [
      'Hệ kính hộp 3 lớp cách âm – cách nhiệt tuyệt đối ngay cả với phòng hướng phố trung tâm',
      'Hệ thống cấp khí tươi liên tục giúp phòng luôn thoáng đãng, không có mùi kín',
      'Sàn gỗ tự nhiên ấm áp cho bàn chân và thảm dệt thủ công kháng khuẩn chống dị ứng',
      'Bàn làm việc Ergonomic rộng rãi hướng sáng tự nhiên dành cho khách công tác kết hợp nghỉ dưỡng',
    ],
    showcaseImage:
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=85',
    secondaryImage:
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=85',
    icon: IconSoundproofLuxury,
  },
];
function resolveUploadImage(rawPath: string | undefined, fallback: string): string {
  if (!rawPath) return fallback;
  if (rawPath.startsWith('http://') || rawPath.startsWith('https://')) return rawPath;
  const clean = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  return `${BACKEND_DOMAIN}/${clean}`;
}

interface LiveRoomItem {
  id?: string | number;
  hotelId?: string | number;
  name?: string;
  pricePerNight?: number | string;
  price?: number | string;
  basePrice?: number | string;
  maxOccupancy?: number;
  capacity?: number;
  imageUrl?: string;
  thumbnail?: string;
  images?: { imageUrl?: string; url?: string }[];
  hotel?: { id?: string | number; name?: string };
}

export default function HotelStrengthsAndRoomHighlights() {
  const [activeStrengthIdx, setActiveStrengthIdx] = useState<number>(0);
  const [activeSubPhotoIdx, setActiveSubPhotoIdx] = useState<number>(0);

  const [activeRoomCardIdx, setActiveRoomCardIdx] = useState<number>(0);
  const [showAllSixRoomCards, setShowAllSixRoomCards] = useState<boolean>(false);
  const [roomCarouselOffset, setRoomCarouselOffset] = useState<number>(0);

  const [liveRooms, setLiveRooms] = useState<LiveRoomItem[]>([]);

  useEffect(() => {
    const fetchBackendData = async () => {
      try {
        const [roomsRes] = await Promise.allSettled([
          apiClient.get('/rooms'),
        ]);

        if (roomsRes.status === 'fulfilled') {
          const rPayload = roomsRes.value?.data ?? roomsRes.value;
          const rList = Array.isArray(rPayload)
            ? rPayload
            : Array.isArray(rPayload?.data)
            ? rPayload.data
            : [];
          setLiveRooms((rList as LiveRoomItem[]).slice(0, 6));
        }
      } catch (err) {
        console.error('Lỗi tải dữ liệu phòng & khách sạn:', err);
      }
    };

    void fetchBackendData();
  }, []);

  const currentStrength =
    HOTEL_STRENGTHS_GALLERY[activeStrengthIdx] || HOTEL_STRENGTHS_GALLERY[0];
  const currentRoomHighlight =
    ROOM_QUALITY_HIGHLIGHTS[activeRoomCardIdx] || ROOM_QUALITY_HIGHLIGHTS[0];

  const displayedStrengthPhoto =
    activeSubPhotoIdx === 0
      ? currentStrength.mainPhoto
      : currentStrength.galleryPhotos[activeSubPhotoIdx - 1]?.url || currentStrength.mainPhoto;

  const visibleRoomCards = showAllSixRoomCards
    ? ROOM_QUALITY_HIGHLIGHTS
    : ROOM_QUALITY_HIGHLIGHTS.slice(roomCarouselOffset, roomCarouselOffset + 4);

  const handleSelectStrength = (idx: number) => {
    setActiveStrengthIdx(idx);
    setActiveSubPhotoIdx(0);
  };

  return (
    <section className="w-full bg-[#1E4752]/[0.03] border-y border-[#1E4752]/10 py-16 sm:py-24 relative overflow-hidden">
      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* TOP 6-CARD HOTEL STRENGTHS STRIP */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
          {HOTEL_STRENGTHS_GALLERY.map((item, idx) => {
            const IconComponent = item.icon;
            const isSelected = activeStrengthIdx === idx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectStrength(idx)}
                className={`group relative rounded-xl bg-white py-5 sm:py-6 px-3 sm:px-4 flex flex-col items-center justify-center text-center border transition-all duration-300 cursor-pointer ${
                  isSelected
                    ? 'border-[#1E4752] shadow-md ring-2 ring-[#1E4752]/15 -translate-y-1'
                    : 'border-[#1E4752]/12 shadow-2xs hover:border-[#1E4752]/35 hover:shadow-sm hover:-translate-y-0.5'
                }`}
              >
                <span
                  className={`absolute top-2.5 right-2.5 w-2 h-2 rounded-full transition-all duration-300 ${
                    isSelected
                      ? 'bg-[#E8A700] scale-110'
                      : 'bg-transparent group-hover:bg-[#1E4752]/25'
                  }`}
                />
                <div className="mb-3 transition-transform duration-300 group-hover:scale-105">
                  <IconComponent className="w-12 h-12 sm:w-13 sm:h-13" />
                </div>
                <span className="text-sm sm:text-[15px] font-bold text-[#1E4752] tracking-tight">
                  {item.shortTitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Gallery Controls */}
        <div className="mt-8 sm:mt-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1E4752] text-[#E8A700] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Điểm cộng khách sạn
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[#1E4752]">
                {currentStrength.badge}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleSelectStrength(
                    (activeStrengthIdx - 1 + HOTEL_STRENGTHS_GALLERY.length) %
                      HOTEL_STRENGTHS_GALLERY.length
                  )
                }
                aria-label="Điểm mạnh trước"
                className="w-9 h-9 rounded-full bg-white border border-[#1E4752]/15 hover:bg-[#1E4752] text-[#1E4752] hover:text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSelectStrength(
                    (activeStrengthIdx + 1) % HOTEL_STRENGTHS_GALLERY.length
                  )
                }
                aria-label="Điểm mạnh tiếp theo"
                className="w-9 h-9 rounded-full bg-white border border-[#1E4752]/15 hover:bg-[#1E4752] text-[#1E4752] hover:text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 6-Slice Expanding Kinetic Accordion Strip (Desktop) */}
          <div className="hidden lg:flex h-[420px] xl:h-[450px] gap-3.5 mb-8">
            {HOTEL_STRENGTHS_GALLERY.map((item, idx) => {
              const isExpanded = activeStrengthIdx === idx;
              const IconComp = item.icon;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectStrength(idx)}
                  onMouseEnter={() => handleSelectStrength(idx)}
                  className={`relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isExpanded
                      ? 'flex-[3.8] shadow-xl ring-2 ring-[#E8A700]/80'
                      : 'flex-1 opacity-85 hover:opacity-100'
                  }`}
                >
                  <img
                    src={item.mainPhoto}
                    alt={item.fullTitle}
                    className={`w-full h-full object-cover transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isExpanded ? 'scale-100' : 'scale-110'
                    }`}
                  />
                  <div
                    className={`absolute inset-0 transition-opacity duration-500 ${
                      isExpanded
                        ? 'bg-gradient-to-t from-[#1E4752]/92 via-[#1E4752]/35 to-transparent'
                        : 'bg-gradient-to-t from-[#1E4752]/88 via-[#1E4752]/45 to-[#1E4752]/20'
                    }`}
                  />

                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                    <span className="tabular-nums w-8 h-8 rounded-full bg-white/95 text-[#1E4752] text-xs font-extrabold flex items-center justify-center shadow-sm">
                      0{idx + 1}
                    </span>
                    {isExpanded && (
                      <span className="tabular-nums inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8A700] text-[#1E4752] text-xs font-bold shadow-sm">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{item.rating} • {item.metricValue}</span>
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-0 inset-x-0 p-5 text-white">
                    {isExpanded ? (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#E8A700]">
                          {item.badge}
                        </p>
                        <h3 className="text-lg sm:text-xl font-bold leading-snug">
                          {item.fullTitle}
                        </h3>
                        <p className="text-xs text-white/85 line-clamp-2 max-w-2xl">
                          {item.subtitle}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center text-center gap-2">
                        <div className="w-9 h-9 rounded-xl bg-white/90 flex items-center justify-center">
                          <IconComp className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-semibold tracking-tight line-clamp-1">
                          {item.shortTitle}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-white border border-[#1E4752]/12 p-6 sm:p-8 lg:p-10 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left 7 Cols: Interactive Main Photo + 3 Sub-Gallery Thumbnails */}
              <div className="lg:col-span-7 space-y-4">
                <div className="relative h-[320px] sm:h-[400px] lg:h-[440px] rounded-xl overflow-hidden bg-[#1E4752]/5 shadow-xs group">
                  <img
                    src={displayedStrengthPhoto}
                    alt={currentStrength.fullTitle}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1E4752]/80 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="tabular-nums px-3.5 py-1.5 rounded-full bg-[#1E4752]/95 text-[#E8A700] text-xs font-bold">
                      {currentStrength.metricValue}
                    </span>
                    <span className="px-3.5 py-1.5 rounded-full bg-white/95 text-[#1E4752] text-xs font-bold">
                      {currentStrength.metricLabel}
                    </span>
                  </div>
                  <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                    <div>
                      <p className="text-xs font-semibold text-[#E8A700]">
                        {activeSubPhotoIdx === 0
                          ? currentStrength.shortTitle
                          : currentStrength.galleryPhotos[activeSubPhotoIdx - 1]?.tag}
                      </p>
                      <p className="text-base sm:text-lg font-bold mt-0.5">
                        {activeSubPhotoIdx === 0
                          ? currentStrength.subtitle
                          : currentStrength.galleryPhotos[activeSubPhotoIdx - 1]?.caption}
                      </p>
                    </div>
                    <span className="tabular-nums hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#1E4752]/90 text-xs font-bold text-[#E8A700]">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{currentStrength.rating}</span>
                    </span>
                  </div>
                </div>

                {/* 4 Gallery Thumbnails */}
                <div className="grid grid-cols-4 gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveSubPhotoIdx(0)}
                    className={`relative h-20 sm:h-24 rounded-xl overflow-hidden cursor-pointer transition-all ${
                      activeSubPhotoIdx === 0
                        ? 'ring-2 ring-[#1E4752] shadow-xs'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={currentStrength.mainPhoto}
                      alt="Ảnh chính"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1.5 left-1.5 right-1.5 px-2 py-0.5 rounded bg-[#1E4752]/85 text-[11px] font-semibold text-white truncate">
                      Tổng quan
                    </span>
                  </button>

                  {currentStrength.galleryPhotos.map((photo, pIdx) => {
                    const thumbIndex = pIdx + 1;
                    const isThumbActive = activeSubPhotoIdx === thumbIndex;
                    return (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => setActiveSubPhotoIdx(thumbIndex)}
                        className={`relative h-20 sm:h-24 rounded-xl overflow-hidden cursor-pointer transition-all ${
                          isThumbActive
                            ? 'ring-2 ring-[#1E4752] shadow-xs'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={photo.url}
                          alt={photo.caption}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-1.5 right-1.5 px-2 py-0.5 rounded bg-[#1E4752]/85 text-[11px] font-semibold text-white truncate">
                          {photo.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 5 Cols: Editorial Story & 4 Hotel Plus Points */}
              <div className="lg:col-span-5 space-y-5">
                <div>
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E4752]/80">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E8A700]" />
                    {currentStrength.badge}
                  </span>
                  <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1E4752] leading-snug">
                    {currentStrength.fullTitle}
                  </h3>
                  <p className="mt-3 text-sm sm:text-[15px] text-[#1E4752]/75 leading-relaxed">
                    {currentStrength.description}
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  <p className="text-xs font-bold text-[#1E4752]">
                    Điểm cộng khách sạn mang lại cho du khách:
                  </p>
                  {currentStrength.plusPoints.map((pt, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 p-3 rounded-xl bg-[#1E4752]/[0.03] border border-[#1E4752]/10"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#1E4752] text-[#E8A700] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span className="text-xs sm:text-[13.5px] font-medium text-[#1E4752] leading-snug">
                        {pt}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

        {/* PART 2: ROOM QUALITY HIGHLIGHTS */}
        <div className="mt-16 sm:mt-20">
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1E4752]/80 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E8A700]" />
              Không gian lưu trú chuẩn mực & tiện nghi vượt trội
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1E4752] tracking-tight leading-tight text-balance">
              Điểm mạnh chất lượng phòng & điểm nhấn lưu trú
            </h2>
          </div>

          {/* Carousel / View Mode Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <p className="tabular-nums text-xs sm:text-sm font-medium text-[#1E4752]/75">
              Chọn từng thẻ điểm nhấn phòng ({activeRoomCardIdx + 1}/06) để xem chi tiết cấu trúc & phòng thực tế
            </p>
            <div className="flex items-center gap-2">
              {!showAllSixRoomCards && (
                <>
                  <button
                    type="button"
                    onClick={() => setRoomCarouselOffset((prev) => Math.max(0, prev - 1))}
                    disabled={roomCarouselOffset === 0}
                    className="w-9 h-9 rounded-full bg-white border border-[#1E4752]/15 hover:bg-[#1E4752] disabled:opacity-40 text-[#1E4752] hover:text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer"
                    aria-label="Trượt sang trái"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomCarouselOffset((prev) => Math.min(2, prev + 1))}
                    disabled={roomCarouselOffset >= 2}
                    className="w-9 h-9 rounded-full bg-white border border-[#1E4752]/15 hover:bg-[#1E4752] disabled:opacity-40 text-[#1E4752] hover:text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer"
                    aria-label="Trượt sang phải"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowAllSixRoomCards((prev) => !prev)}
                className="px-3.5 py-1.5 rounded-full bg-white border border-[#1E4752]/15 hover:bg-[#1E4752] text-[#1E4752] hover:text-white text-xs font-semibold transition-all shadow-2xs cursor-pointer"
              >
                {showAllSixRoomCards ? 'Thu gọn 4 thẻ' : 'Mở rộng cả 06 điểm nhấn'}
              </button>
            </div>
          </div>

          {/* Numbered Cards Grid */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              showAllSixRoomCards ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
            } gap-5 lg:gap-6`}
          >
            {visibleRoomCards.map((card) => {
              const globalIdx = ROOM_QUALITY_HIGHLIGHTS.findIndex((c) => c.id === card.id);
              const isCardActive = activeRoomCardIdx === globalIdx;
              const IconComp = card.icon;

              return (
                <div
                  key={card.id}
                  onClick={() => setActiveRoomCardIdx(globalIdx)}
                  className={`group relative rounded-2xl p-6 sm:p-8 min-h-[330px] flex flex-col justify-between cursor-pointer border transition-all duration-300 ${
                    isCardActive
                      ? 'bg-white border-[#1E4752] shadow-lg ring-2 ring-[#1E4752]/15 -translate-y-1'
                      : 'bg-white/75 hover:bg-white border-[#1E4752]/12 shadow-2xs hover:shadow-md hover:-translate-y-0.5'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`tabular-nums font-mono text-sm sm:text-base transition-colors ${
                          isCardActive ? 'text-[#1E4752] font-bold' : 'text-[#1E4752]/55 font-medium'
                        }`}
                      >
                        {card.num}
                      </span>
                      {isCardActive && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E8A700]/20 text-[#1E4752] text-[11px] font-bold">
                          Đang xem
                        </span>
                      )}
                    </div>

                    <h3 className="mt-5 text-lg sm:text-xl font-bold text-[#1E4752] tracking-tight leading-snug">
                      {card.title}
                    </h3>

                    <p className="mt-3 text-sm text-[#1E4752]/75 leading-relaxed">
                      {card.shortDesc}
                    </p>
                  </div>

                  <div className="mt-6 pt-2 flex items-end justify-between">
                    <div className="transition-transform duration-300 group-hover:scale-105">
                      <IconComp className="w-12 h-12 sm:w-13 sm:h-13" />
                    </div>
                    <span
                      className={`text-xs font-semibold inline-flex items-center gap-1 transition-opacity ${
                        isCardActive
                          ? 'text-[#1E4752] opacity-100'
                          : 'text-[#1E4752]/65 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      Chi tiết phòng <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 rounded-2xl bg-white border border-[#1E4752]/12 p-6 sm:p-8 lg:p-10 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="relative h-[320px] sm:h-[400px] lg:h-[440px] rounded-xl overflow-hidden shadow-xs group">
                  <img
                    src={currentRoomHighlight.showcaseImage}
                    alt={currentRoomHighlight.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1E4752]/65 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="tabular-nums px-3.5 py-1.5 rounded-full bg-[#1E4752] text-[#E8A700] text-xs font-bold shadow-sm">
                      Điểm nhấn {currentRoomHighlight.num} • {currentRoomHighlight.title}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {currentRoomHighlight.specs.map((spec, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-3.5 rounded-xl bg-[#1E4752]/[0.03] border border-[#1E4752]/10"
                    >
                      <p className="text-xs font-medium text-[#1E4752]/65">
                        {spec.label}
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-[#1E4752] mt-1 leading-snug">
                        {spec.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div>
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E4752]/80">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E8A700]" />
                    Tiêu chuẩn chất lượng trong phòng nghỉ
                  </span>
                  <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1E4752] leading-snug">
                    {currentRoomHighlight.detailHeadline}
                  </h3>
                  <p className="mt-3 text-sm sm:text-[15px] text-[#1E4752]/75 leading-relaxed">
                    {currentRoomHighlight.detailDesc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {currentRoomHighlight.inRoomHighlights.map((hl, hIdx) => (
                    <div
                      key={hIdx}
                      className="flex items-start gap-2.5 p-3 rounded-xl bg-[#1E4752]/[0.03] border border-[#1E4752]/10"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#1E4752] text-[#E8A700] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span className="text-xs sm:text-[13.5px] font-medium text-[#1E4752] leading-snug">
                        {hl}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Backend Rooms Strip */}
            {liveRooms.length > 0 && (
              <div className="mt-10 pt-8 border-t border-[#1E4752]/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div className="flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-[#1E4752]" />
                    <h4 className="text-sm sm:text-base font-bold text-[#1E4752]">
                      Hạng phòng thực tế sở hữu điểm nhấn &ldquo;{currentRoomHighlight.title}&rdquo;
                    </h4>
                  </div>
                  <Link
                    href="/hotels_home"
                    className="text-xs sm:text-sm font-bold text-[#1E4752] hover:underline underline-offset-4 inline-flex items-center gap-1 transition-colors"
                  >
                    Khám phá tất cả hạng phòng <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {liveRooms.slice(0, 4).map((room, rIdx) => {
                    const rawImg =
                      room?.images?.[0]?.imageUrl ||
                      room?.images?.[0]?.url ||
                      room?.imageUrl ||
                      room?.thumbnail;
                    const imgSrc = resolveUploadImage(
                      rawImg,
                      currentRoomHighlight.showcaseImage
                    );
                    const price = Number(
                      room?.pricePerNight || room?.price || room?.basePrice || 0
                    );
                    const hotelId = room?.hotel?.id || room?.hotelId || 1;

                    return (
                      <Link
                        key={room?.id || rIdx}
                        href={`/hotels_home/${hotelId}`}
                        className="group flex flex-col rounded-xl bg-white border border-[#1E4752]/12 hover:border-[#1E4752]/35 overflow-hidden shadow-2xs hover:shadow-md transition-all"
                      >
                        <div className="relative h-48 sm:h-52 overflow-hidden bg-[#1E4752]/5">
                          <img
                            src={imgSrc}
                            alt={room?.name || 'Hạng phòng tuyển chọn'}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src =
                                currentRoomHighlight.showcaseImage;
                            }}
                          />
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#1E4752]/90 text-[#E8A700] text-[11px] font-semibold">
                            Tuyển chọn
                          </span>
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <h5 className="text-sm sm:text-base font-bold text-[#1E4752] line-clamp-1">
                              {room?.name || `Hạng phòng nghỉ dưỡng ${rIdx + 1}`}
                            </h5>
                            <p className="tabular-nums mt-1 text-xs text-[#1E4752]/70 line-clamp-1">
                              {room?.hotel?.name || 'Hệ thống khách sạn đối tác Traveleke'} • Tối đa{' '}
                              {room?.maxOccupancy || room?.capacity || 2} khách
                            </p>
                          </div>
                          <div className="mt-3 pt-2.5 border-t border-[#1E4752]/10 flex items-center justify-between">
                            <span className="tabular-nums text-xs font-extrabold text-[#1E4752]">
                              {price > 0 ? (
                                <>
                                  {price.toLocaleString('vi-VN')} ₫
                                  <span className="text-[11px] font-normal text-[#1E4752]/65">/đêm</span>
                                </>
                              ) : (
                                'Xem giá theo ngày'
                              )}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4752] group-hover:translate-x-0.5 transition-transform">
                              <span>Xem phòng</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
