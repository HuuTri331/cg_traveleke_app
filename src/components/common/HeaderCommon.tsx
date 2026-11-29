'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Globe,
  Tag,
  User,
  ClipboardList,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Building2,
  BedDouble,
  Search,
  Home,
} from 'lucide-react';

import logo from '@/assets/image/logo.png';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';

const BACKEND_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');

const getAvatarUrl = (url?: string | null) => {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

const NAV_LINKS = [
  { label: 'Trang chủ', href: '/home', icon: Home },
  { label: 'Khách sạn & Resort', href: '/hotels_home', icon: Building2 },
  { label: 'Bộ sưu tập hạng phòng', href: '/room_home', icon: BedDouble },
  { label: 'Tra cứu danh bạ', href: '/hotel-search', icon: Search },
];

const dropdownItemClass =
  'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-[#1E4752] transition-colors hover:bg-[#1E4752]/6';

export default function HeaderCommon() {
  const pathname = usePathname();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const { customer, isCustomerAuthenticated, isCustomerLoading, customerLogout } = useCustomerAuth();
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const avatarUrl = customer ? getAvatarUrl(customer.avatarUrl) : null;

  return (
    <header
      className={`sticky top-0 w-full bg-white/95 backdrop-blur-md transition-all duration-200 z-40 ${
        scrolled
          ? 'border-b border-[#1E4752]/14 shadow-[0_8px_28px_-10px_rgba(30,71,82,0.10)]'
          : 'border-b border-[#1E4752]/10'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-8">
          <Link href="/home" className="shrink-0 flex items-center gap-2.5 group">
            <Image
              src={logo}
              alt="Traveleke Hospitality"
              className="h-10 sm:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              priority
            />
          </Link>

          {/* Single-line Desktop Navigation (Navigation height cap <= 72px, zero dead href="#") */}
          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((item) => {
              const isActive =
                item.href === '/home'
                  ? pathname === '/' || pathname === '/home'
                  : pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-2 rounded-xl text-sm transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1E4752] text-white font-semibold'
                      : 'text-[#1E4752]/85 hover:text-[#1E4752] hover:bg-[#1E4752]/6 font-medium'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Curated Promotions Pill (WCAG AA contrast: #1E4752 text on tinted gold surface) */}
          <Link
            href="/hotels_home"
            className="hidden xl:inline-flex items-center gap-1.5 rounded-xl bg-[#E8A700]/16 border border-[#E8A700]/40 px-3 py-1.5 text-xs font-bold text-[#1E4752] transition-colors hover:bg-[#E8A700]/26 whitespace-nowrap"
          >
            <Tag className="h-3.5 w-3.5 text-[#1E4752] shrink-0" />
            <span>Ưu đãi mùa lễ hội</span>
          </Link>

          {/* My Bookings Quick Access */}
          <Link
            href="/booking-history"
            className={`hidden md:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              pathname === '/booking-history'
                ? 'bg-[#1E4752]/10 text-[#1E4752] font-bold'
                : 'text-[#1E4752]/80 hover:bg-[#1E4752]/6 hover:text-[#1E4752]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 shrink-0" />
            <span>Đơn đặt của tôi</span>
          </Link>

          {/* Locale Indicator */}
          <span
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#1E4752]/14 px-2.5 py-1.5 text-xs font-semibold text-[#1E4752]/80 select-none"
            title="Ngôn ngữ Tiếng Việt — Tiền tệ VND"
          >
            <Globe className="h-3.5 w-3.5 text-[#1E4752]/70" />
            <span className="tabular-nums">VI · VND</span>
          </span>

          {/* Auth Area */}
          {isCustomerLoading ? (
            <div className="h-9 w-28 rounded-xl lux-shimmer" />
          ) : isCustomerAuthenticated && customer ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-[#1E4752]/14 bg-white px-2.5 py-1.5 transition-colors hover:bg-[#1E4752]/5 cursor-pointer"
              >
                <div className="relative h-7.5 w-7.5 shrink-0 overflow-hidden rounded-lg ring-1.5 ring-[#E8A700]">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={customer.fullName} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#1E4752] text-xs font-bold text-[#E8A700] uppercase">
                      {customer.fullName.slice(0, 2)}
                    </div>
                  )}
                </div>
                <span className="hidden sm:inline text-xs font-bold text-[#1E4752] max-w-28 truncate">
                  {customer.fullName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#1E4752]/65" />
              </button>

              {isUserMenuOpen && (
                <div className="lux-scale-in absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[#1E4752]/15 bg-white shadow-[0_20px_44px_-12px_rgba(30,71,82,0.18)]">
                  <div className="flex items-center gap-3 border-b border-[#1E4752]/10 px-4 py-3.5 bg-[#1E4752]/4">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl ring-1.5 ring-[#E8A700]">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt={customer.fullName} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#1E4752] text-sm font-bold text-[#E8A700] uppercase">
                          {customer.fullName.slice(0, 2)}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#1E4752]">{customer.fullName}</p>
                      <p className="truncate text-xs text-[#1E4752]/65">{customer.email}</p>
                    </div>
                  </div>

                  <div className="py-1">
                    <Link href="/home" className={dropdownItemClass} onClick={() => setIsUserMenuOpen(false)}>
                      <User className="h-4 w-4 text-[#1E4752]/70 shrink-0" />
                      <span>Trang cá nhân & Khám phá</span>
                    </Link>
                    <Link
                      href="/booking-history"
                      className={dropdownItemClass}
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <ClipboardList className="h-4 w-4 text-[#1E4752]/70 shrink-0" />
                      <span>Lịch sử đơn đặt phòng</span>
                    </Link>
                  </div>

                  <div className="border-t border-[#1E4752]/10 p-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setIsUserMenuOpen(false);
                        await customerLogout();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 text-rose-600 shrink-0" />
                      <span>Đăng xuất tài khoản</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/customer-login"
                className="lux-press inline-flex items-center gap-1.5 rounded-xl border border-[#1E4752]/25 px-3.5 py-2 text-xs font-bold text-[#1E4752] transition-colors hover:bg-[#1E4752]/6 whitespace-nowrap"
              >
                <User className="h-3.5 w-3.5 text-[#1E4752] shrink-0" />
                <span>Đăng nhập</span>
              </Link>

              <Link
                href="/register"
                className="lux-press rounded-xl bg-[#E8A700] hover:bg-[#d69a00] px-4 py-2 text-xs font-extrabold text-[#1E4752] transition-colors whitespace-nowrap"
              >
                Đăng ký
              </Link>
            </div>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Mở trình đơn di động"
            className="lg:hidden flex h-9.5 w-9.5 items-center justify-center rounded-xl border border-[#1E4752]/18 text-[#1E4752] hover:bg-[#1E4752]/6 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#1E4752]/10 bg-white px-4 py-3 space-y-1 shadow-lg">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/home'
                ? pathname === '/' || pathname === '/home'
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive ? 'bg-[#1E4752] text-white' : 'text-[#1E4752] hover:bg-[#1E4752]/6'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Link
            href="/booking-history"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E4752] hover:bg-[#1E4752]/6"
          >
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span>Đơn đặt phòng của tôi</span>
          </Link>
        </div>
      )}
    </header>
  );
}
