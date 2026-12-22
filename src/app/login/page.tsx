'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import logo from '@/assets/image/logo.png';
import pmsBackdrop from '@/assets/image/banner.png';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowUpRight,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  Building2,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';

function OpsLoginSkeleton() {
  return (
    <div className="ops-auth-surface min-h-[100dvh] grid lg:grid-cols-12 bg-[#0B1417]">
      <div className="hidden lg:block lg:col-span-7 bg-[#0F1E23] relative overflow-hidden" />
      <div className="lg:col-span-5 flex items-center justify-center px-6 py-12 border-l border-white/[0.07]">
        <div className="w-full max-w-[390px] space-y-5">
          <div className="h-9 w-36 rounded-lg bg-white/[0.06] animate-pulse" />
          <div className="h-8 w-64 rounded-lg bg-white/[0.06] animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-white/[0.06] animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-white/[0.06] animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-white/[0.06] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading: isStaffLoading, defaultLandingRoute } = useAuth();
  const { isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isStaffLoading && isAuthenticated) {
      router.replace(defaultLandingRoute);
      return;
    }
    if (!isCustomerLoading && isCustomerAuthenticated) {
      router.replace('/home');
    }
  }, [isStaffLoading, isAuthenticated, defaultLandingRoute, isCustomerLoading, isCustomerAuthenticated, router]);

  if (isStaffLoading || isAuthenticated || isCustomerAuthenticated) {
    return <OpsLoginSkeleton />;
  }

  const handleKeyModifiers = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ Email nhân sự và Mật khẩu.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      await login({ email: email.trim(), password });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ops-auth-surface min-h-[100dvh] grid lg:grid-cols-12 bg-[#0B1417] text-slate-100 font-sans">
      {/* Left Column — Architectural Hospitality Operations Overview */}
      <aside className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#0E1C21] p-12 xl:p-16 flex-col justify-between border-r border-white/[0.08]">
        {/* Real Property Photography + Deep Architectural Scrim */}
        <div className="absolute inset-0 overflow-hidden">
          <Image
            src={pmsBackdrop}
            alt="Hệ thống điều hành khách sạn Traveleke PMS"
            fill
            priority
            sizes="58vw"
            className="object-cover object-center opacity-40 lux-photo-drift"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#091215] via-[#0E1C21]/86 to-[#0B1417]/75" />
          {/* Precision Coordinate Dot Grid */}
          <div
            className="absolute inset-0 opacity-[0.08] pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
              backgroundSize: '28px 28px',
            }}
          />
        </div>

        {/* Top Identity Strip */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5 rounded-xl bg-white/[0.06] border border-white/12 backdrop-blur-md px-3.5 py-2">
            <Building2 className="h-4 w-4 text-[#E8A700]" strokeWidth={1.75} />
            <span className="text-xs font-semibold text-slate-200">
              Traveleke Property Management System
            </span>
          </div>
          <Link
            href="/home"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            <span>Cổng đặt phòng khách hàng</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#E8A700]" strokeWidth={1.75} />
          </Link>
        </div>

        {/* Center / Bottom Operational Narrative */}
        <div className="relative z-10 max-w-xl space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-4xl xl:text-[2.85rem] font-semibold text-white leading-[1.13] tracking-tight">
              Điều phối vận hành lưu trú, sổ cái Folio & ca trực theo thời gian thực.
            </h1>
            <p className="text-slate-300/90 text-base leading-relaxed max-w-[54ch]">
              Bàn làm việc tập trung dành cho Lễ tân, Quản lý cơ sở lưu trú và Quản trị viên hệ thống với phân quyền cách ly đa khách sạn nghiêm ngặt.
            </p>
          </div>

          {/* Clean Architectural Operational Pillars (Divided hairlines, no nested card slop) */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/12 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-white">Cách ly Đa Cơ Sở</p>
              <p className="text-slate-400 leading-relaxed">
                Kiểm soát truy cập RBAC theo đúng khách sạn và ca làm việc.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-white">Đối soát 4-Mắt</p>
              <p className="text-slate-400 leading-relaxed">
                Bảo toàn bút toán Folio, nhận/trả phòng và điều chuyển phòng.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-white">Phiên Xoay Vòng</p>
              <p className="text-slate-400 leading-relaxed">
                Xác thực Opaque Cookie gắn chữ ký thiết bị chống đánh cắp.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Column — High-Precision Operator Sign-In Console */}
      <main className="lg:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 bg-[#0B1417]">
        {/* Top Mobile/Console Bar */}
        <div className="flex items-center justify-between">
          <Link href="/home" className="inline-flex items-center gap-2.5">
            <Image
              src={logo}
              alt="Traveleke"
              className="h-9 w-auto object-contain brightness-0 invert"
              priority
            />
            <span className="rounded-md bg-[#E8A700]/15 border border-[#E8A700]/35 px-2 py-0.5 text-[11px] font-bold text-[#F5C451]">
              OPS
            </span>
          </Link>
          <Link
            href="/customer-login"
            className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            Dành cho Khách hàng →
          </Link>
        </div>

        {/* Form Console */}
        <div className="w-full max-w-[390px] mx-auto my-auto py-8">
          <div className="lux-fade-up mb-8 space-y-2">
            <h2 className="text-2xl sm:text-[1.75rem] font-bold text-white tracking-tight">
              Đăng nhập Bảng điều khiển
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sử dụng tài khoản nhân sự được cấp phép để mở ca làm việc.
            </p>
          </div>

          {/* Error Alert */}
          {errorMsg && (
            <div
              role="alert"
              className="lux-scale-in mb-6 flex items-start gap-3 rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-red-200"
            >
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-400" strokeWidth={1.75} />
              <p className="text-xs sm:text-sm font-medium leading-relaxed">{errorMsg}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="lux-fade-up lux-stagger-1 space-y-5">
            {/* Email input */}
            <div className="space-y-2">
              <label
                htmlFor="staff-login-email"
                className="block text-sm font-semibold text-slate-200"
              >
                Email nhân sự
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="staff-login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="nhanvien@traveleke.com"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white/[0.04] hover:bg-white/[0.06] border border-white/14 rounded-xl text-sm text-white placeholder-slate-500 outline-none focus:border-[#E8A700] focus:bg-[#0F1D22] focus:ring-3 focus:ring-[#E8A700]/20 transition-all"
                />
              </div>
            </div>

            {/* Password input with Caps Lock Detection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="staff-login-password"
                  className="block text-sm font-semibold text-slate-200"
                >
                  Mật khẩu
                </label>
                {capsLockOn && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 rounded-md">
                    <KeyRound className="h-3 w-3" strokeWidth={1.75} />
                    <span>Caps Lock đang bật</span>
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="staff-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  onKeyUp={handleKeyModifiers}
                  onKeyDown={handleKeyModifiers}
                  onBlur={() => setCapsLockOn(false)}
                  placeholder="Nhập mật khẩu nội bộ"
                  required
                  className="w-full pl-10 pr-11 py-3 bg-white/[0.04] hover:bg-white/[0.06] border border-white/14 rounded-xl text-sm text-white placeholder-slate-500 outline-none focus:border-[#E8A700] focus:bg-[#0F1D22] focus:ring-3 focus:ring-[#E8A700]/20 transition-all"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {/* Primary Tactile Submit CTA */}
            <button
              type="submit"
              disabled={loading}
              className="lux-press group w-full mt-2 py-3.5 px-5 bg-[#E8A700] hover:bg-[#F2B318] text-[#0B1417] font-extrabold text-sm rounded-xl shadow-[0_12px_28px_-10px_rgba(232,167,0,0.38)] flex items-center justify-center gap-2 transition-all disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 border-2 border-[#0B1417]/30 border-t-[#0B1417] rounded-full animate-spin" />
                  <span>Đang mở phiên vận hành...</span>
                </>
              ) : (
                <>
                  <span>Truy cập Bảng điều khiển</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={2.25}
                  />
                </>
              )}
            </button>
          </form>

          {/* Security Notice */}
          <div className="lux-fade-up lux-stagger-2 mt-8 pt-6 border-t border-white/[0.08] flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
            <ShieldCheck className="h-4 w-4 text-[#E8A700] shrink-0 mt-0.5" strokeWidth={1.75} />
            <span>
              Mọi thao tác đăng nhập và xử lý nghiệp vụ trên cổng quản trị đều được ghi vết kiểm toán (Audit Log) theo tài khoản và địa chỉ IP.
            </span>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-xs text-slate-500 flex items-center justify-between gap-4">
          <span>© 2026 Traveleke Operations</span>
          <span className="tabular-nums">PMS v2.6</span>
        </footer>
      </main>
    </div>
  );
}
