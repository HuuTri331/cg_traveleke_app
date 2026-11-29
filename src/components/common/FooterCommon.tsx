import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck, Headphones, CreditCard, Building2, Mail, Phone } from 'lucide-react';

import logo from '@/assets/image/logo.png';
import visa from '@/assets/image/visa.png';
import visa1 from '@/assets/image/visa1.png';
import visa2 from '@/assets/image/visa2.png';
import visa3 from '@/assets/image/visa3.png';
import visa4 from '@/assets/image/visa4.png';
import visa5 from '@/assets/image/visa5.png';
import visa6 from '@/assets/image/visa6.png';
import visa7 from '@/assets/image/visa7.png';

export default function FooterCommon() {
  const paymentPartners = [visa, visa1, visa2, visa3, visa4, visa5, visa6, visa7];

  return (
    <footer className="w-full bg-[#1E4752] text-white pt-14 pb-10 border-t border-[#1E4752]/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Assurance Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-10 mb-10 border-b border-white/12">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/12">
              <ShieldCheck className="w-5 h-5 text-[#E8A700]" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Thanh toán bảo mật</h4>
              <p className="text-xs text-white/75">Cổng VNPay đối soát chữ ký số</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/12">
              <Building2 className="w-5 h-5 text-[#E8A700]" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Lưu trú kiểm định</h4>
              <p className="text-xs text-white/75">Khách sạn & resort xác thực trực tiếp</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/12">
              <Headphones className="w-5 h-5 text-[#E8A700]" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Lễ tân đồng hành 24/7</h4>
              <p className="text-xs text-white/75">Phân công nhân sự hỗ trợ từng đơn</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/12">
              <CreditCard className="w-5 h-5 text-[#E8A700]" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Giữ phòng tức thì</h4>
              <p className="text-xs text-white/75">Khóa phòng chống đặt trùng 15 phút</p>
            </div>
          </div>
        </div>

        {/* Focused 3-Column Editorial Footer (Zero dead href="#" links) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 pb-10">
          <div className="md:col-span-5 space-y-4">
            <Link href="/home" className="inline-block">
              <Image
                src={logo}
                alt="Traveleke Hospitality"
                className="h-11 w-auto object-contain brightness-0 invert opacity-95"
              />
            </Link>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-md">
              Nền tảng đặt phòng khách sạn, khu nghỉ dưỡng tuyển chọn và quản trị kỳ lưu trú minh bạch tại Việt Nam.
            </p>
            <div className="space-y-1.5 pt-1 text-xs text-white/80">
              <p className="flex items-center gap-2 tabular-nums">
                <Phone className="h-3.5 w-3.5 text-[#E8A700]" />
                <span>Tổng đài điều phối lưu trú: 1900 6868 (24/7)</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#E8A700]" />
                <span>concierge@traveleke.vn</span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-bold text-[#E8A700]">Điều hướng nhanh</h3>
            <ul className="space-y-2 text-xs sm:text-sm text-white/80">
              <li>
                <Link href="/home" className="hover:text-[#E8A700] transition-colors">
                  Trang chủ khám phá
                </Link>
              </li>
              <li>
                <Link href="/hotels_home" className="hover:text-[#E8A700] transition-colors">
                  Hệ thống khách sạn & resort
                </Link>
              </li>
              <li>
                <Link href="/room_home" className="hover:text-[#E8A700] transition-colors">
                  Bộ sưu tập hạng phòng
                </Link>
              </li>
              <li>
                <Link href="/booking-history" className="hover:text-[#E8A700] transition-colors">
                  Tra cứu đơn đặt phòng của tôi
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#E8A700] transition-colors">
                  Cổng vận hành nội bộ (PMS)
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-[#E8A700]">Đối tác thanh toán được chứng thực</h3>
            <p className="text-xs text-white/75 leading-relaxed">
              Chấp nhận thẻ ATM nội địa, QR Pay ngân hàng, Visa, Mastercard và JCB qua cổng thanh toán VNPay.
            </p>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {paymentPartners.map((src, index) => (
                <div
                  key={index}
                  className="flex items-center justify-center rounded-lg bg-white p-1.5"
                >
                  <Image
                    src={src}
                    alt={`Phương thức thanh toán ${index + 1}`}
                    className="h-6 w-auto object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-6 border-t border-white/12 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/65">
          <p className="tabular-nums">© 2026 Traveleke Hospitality Platform. Bảo lưu mọi quyền.</p>
          <p>Cam kết bảo mật phiên xác thực & minh bạch giá phòng theo đêm.</p>
        </div>
      </div>
    </footer>
  );
}
