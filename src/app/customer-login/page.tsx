'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import logo from '@/assets/image/logo.png';
import resortBackdrop from '@/assets/image/background.png';
import {
  safeInternalRedirect,
  useCustomerAuth,
} from '@/features/auth/context/CustomerAuthContext';
import {
  ACCOUNT_SUSPENDED_UNPAID_SPAM_CODE,
  DEFAULT_SPAM_SUSPENSION_MESSAGE,
  SPAM_SUSPENSION_STORAGE_KEY,
} from '@/services/api/client';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Clock,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';

function AuthSplitSkeleton() {
  return (
    <div className="luxury-site min-h-[100dvh] grid lg:grid-cols-12 bg-white">
      <div className="hidden lg:block lg:col-span-6 bg-[#1E4752] relative overflow-hidden">
        <div className="absolute inset-0 lux-shimmer opacity-30" />
      </div>
      <div className="lg:col-span-6 flex items-center justify-center px-6 py-12 lg:px-16">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="h-10 w-36 rounded-lg lux-shimmer" />
          <div className="space-y-2.5 pt-2">
            <div className="h-8 w-64 rounded-lg lux-shimmer" />
            <div className="h-4 w-72 rounded-md lux-shimmer" />
          </div>
          <div className="space-y-4 pt-3">
            <div className="h-12 w-full rounded-xl lux-shimmer" />
            <div className="h-12 w-full rounded-xl lux-shimmer" />
            <div className="h-12 w-full rounded-xl lux-shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}

function readStoredSuspensionNotice(): { message: string; suspendedUntilMs: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SPAM_SUSPENSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { message?: string; suspendedUntil?: string | number };
    const untilMs =
      typeof parsed?.suspendedUntil === 'number'
        ? parsed.suspendedUntil
        : parsed?.suspendedUntil
          ? new Date(parsed.suspendedUntil).getTime()
          : NaN;
    if (!Number.isFinite(untilMs) || untilMs <= Date.now()) {
      window.sessionStorage.removeItem(SPAM_SUSPENSION_STORAGE_KEY);
      return null;
    }
    return {
      message: parsed?.message?.trim() || DEFAULT_SPAM_SUSPENSION_MESSAGE,
      suspendedUntilMs: untilMs,
    };
  } catch {
    return null;
  }
}

function CustomerLoginForm() {
  const { customerLogin, isCustomerLoading, isCustomerAuthenticated } = useCustomerAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isVerifiedParam = searchParams.get('verified') === 'true';
  const isSuspendedParam = searchParams.get('suspended') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [suspensionBanner, setSuspensionBanner] = useState<{
    message: string;
    suspendedUntilMs: number;
  } | null>(() => {
    const stored = readStoredSuspensionNotice();
    if (stored) return stored;
    if (isSuspendedParam) {
      return {
        message: DEFAULT_SPAM_SUSPENSION_MESSAGE,
        suspendedUntilMs: Date.now() + 30 * 60 * 1000,
      };
    }
    return null;
  });
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!suspensionBanner) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNowTickMs(current);
      if (current >= suspensionBanner.suspendedUntilMs) {
        setSuspensionBanner(null);
        try {
          window.sessionStorage.removeItem(SPAM_SUSPENSION_STORAGE_KEY);
        } catch {
          // ignore
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [suspensionBanner]);

  // Đã đăng nhập thành công mà cố quay về trang login -> Đá thẳng về trang chủ (/home)
  useEffect(() => {
    if (!isCustomerLoading && isCustomerAuthenticated) {
      router.replace('/home');
    }
  }, [isCustomerLoading, isCustomerAuthenticated, router]);

  if (isCustomerLoading || isCustomerAuthenticated) {
    return <AuthSplitSkeleton />;
  }

  const handleKeyModifiers = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);

    if (!email.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ địa chỉ email và mật khẩu.');
      return;
    }

    const redirectParam = safeInternalRedirect(searchParams.get('redirect'));
    setIsSubmitting(true);

    try {
      await customerLogin({ email: email.trim(), password }, redirectParam);
    } catch (err: unknown) {
      const typedErr = err as Error & {
        code?: string;
        accountSuspended?: boolean;
        suspendedUntil?: string;
        lockedUntil?: number;
        requiresVerification?: boolean;
        email?: string;
        response?: {
          data?: {
            code?: string;
            accountSuspended?: boolean;
            suspendedUntil?: string;
            lockedUntil?: number;
            message?: string;
            requiresVerification?: boolean;
            email?: string;
          };
        };
      };
      const errorData = typedErr?.response?.data;
      const isSpamSuspended =
        typedErr?.code === ACCOUNT_SUSPENDED_UNPAID_SPAM_CODE ||
        errorData?.code === ACCOUNT_SUSPENDED_UNPAID_SPAM_CODE ||
        Boolean(typedErr?.accountSuspended) ||
        Boolean(errorData?.accountSuspended);

      if (isSpamSuspended) {
        const untilRaw =
          errorData?.suspendedUntil ??
          typedErr?.suspendedUntil ??
          errorData?.lockedUntil ??
          typedErr?.lockedUntil;
        const resolvedUntilMs =
          typeof untilRaw === 'number'
            ? untilRaw
            : untilRaw
              ? new Date(untilRaw).getTime()
              : Date.now() + 30 * 60 * 1000;
        const msg =
          errorData?.message ||
          (typedErr instanceof Error && typedErr.message
            ? typedErr.message
            : DEFAULT_SPAM_SUSPENSION_MESSAGE);
        setSuspensionBanner({
          message: msg,
          suspendedUntilMs: Number.isFinite(resolvedUntilMs)
            ? resolvedUntilMs
            : Date.now() + 30 * 60 * 1000,
        });
        try {
          window.sessionStorage.setItem(
            SPAM_SUSPENSION_STORAGE_KEY,
            JSON.stringify({
              message: msg,
              suspendedUntil: new Date(resolvedUntilMs).toISOString(),
            }),
          );
        } catch {
          // ignore
        }
        setError('');
        return;
      }

      const isUnverified =
        Boolean(typedErr?.requiresVerification) ||
        Boolean(errorData?.requiresVerification) ||
        (typeof errorData?.message === 'string' && errorData.message.includes('xác thực')) ||
        (typedErr instanceof Error && typedErr.message.includes('xác thực'));

      if (isUnverified) {
        setNeedsVerification(true);
        setUnverifiedEmail(errorData?.email || typedErr?.email || email.trim());
      }
      setError(
        errorData?.message ||
          (typedErr instanceof Error ? typedErr.message : 'Đăng nhập thất bại. Vui lòng thử lại.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="luxury-site min-h-[100dvh] grid lg:grid-cols-12 bg-white">
      {/* Left Column — Real Editorial Hospitality Photography & Concierge Story */}
      <aside className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#1E4752] p-12 xl:p-16 flex-col justify-between">
        {/* Real Sanctuary Photography with Slow Drift */}
        <div className="absolute inset-0 overflow-hidden">
          <Image
            src={resortBackdrop}
            alt="Không gian nghỉ dưỡng tuyển chọn tại Traveleke"
            fill
            priority
            sizes="50vw"
            className="object-cover object-center lux-photo-drift"
          />
          {/* Deep Ocean Teal Layered Scrim for WCAG AAA Text Readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#132F37]/95 via-[#1E4752]/72 to-[#132F37]/55" />
          {/* Subtle Architectural Frame Inset */}
          <div className="absolute inset-6 border border-white/12 rounded-2xl pointer-events-none" />
        </div>

        {/* Top Bar inside Editorial Visual */}
        <div className="relative z-10 flex items-center justify-between">
          <Link
            href="/home"
            className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 backdrop-blur-md px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#E8A700]" strokeWidth={1.75} />
            <span>Khám phá trang chủ</span>
          </Link>
          <span className="text-xs font-medium text-white/80 tabular-nums">
            Traveleke Sanctuary Collection
          </span>
        </div>

        {/* Bottom Editorial Composition (Max 3 elements — Zero generic icon tile slop) */}
        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="font-display text-4xl xl:text-[2.75rem] font-semibold text-white leading-[1.14] tracking-tight">
            Mỗi kỳ nghỉ là một <em className="italic font-normal text-[#F5C451] pr-1">dấu ấn</em> được chăm chút riêng cho bạn.
          </h1>
          <p className="text-white/85 text-base leading-relaxed max-w-[46ch]">
            Truy cập sổ đặt phòng cá nhân, quản lý lịch trình lưu trú và nhận hỗ trợ trực tiếp từ quầy lễ tân khách sạn theo thời gian thực.
          </p>

          {/* Architectural Divider & Trust Proof */}
          <div className="pt-5 border-t border-white/15 flex items-center justify-between gap-6 text-xs text-white/80">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#E8A700] shrink-0" strokeWidth={1.75} />
              <span>Phiên bảo mật tự động & xác thực chính chủ</span>
            </div>
            <span className="text-[#F5C451] font-semibold shrink-0 tabular-nums">24/7 Concierge</span>
          </div>
        </div>
      </aside>

      {/* Right Column — Focused Authentication Surface */}
      <main className="lg:col-span-6 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 xl:px-24 bg-white">
        {/* Mobile & Tablet Top Navigation */}
        <div className="flex items-center justify-between">
          <Link href="/home" className="inline-flex items-center gap-2 group">
            <Image
              src={logo}
              alt="Traveleke"
              className="h-10 sm:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              priority
            />
          </Link>
          <Link
            href="/home"
            className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4752]/80 hover:text-[#1E4752] transition-colors py-1.5 px-3 rounded-lg hover:bg-[#1E4752]/5"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Trang chủ</span>
          </Link>
        </div>

        {/* Form Container */}
        <div className="w-full max-w-[420px] mx-auto my-auto py-8">
          <div className="lux-fade-up mb-8">
            <h2 className="font-display text-3xl sm:text-[2rem] font-bold text-[#1E4752] tracking-tight leading-tight">
              Đăng nhập tài khoản
            </h2>
            <p className="mt-2 text-sm text-[#1E4752]/75 leading-relaxed">
              Chào mừng bạn quay trở lại. Nhập Gmail đã xác thực để tiếp tục hành trình.
            </p>
          </div>

          {/* Verified Success State Banner */}
          {isVerifiedParam && (
            <div
              role="status"
              className="lux-scale-in mb-6 flex items-start gap-3 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/[0.04] px-4 py-3.5 text-sm text-[#1E4752]"
            >
              <CheckCircle2 className="h-5 w-5 text-[#E8A700] shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="leading-relaxed">
                <p className="font-semibold text-[#1E4752]">Đã kích hoạt tài khoản thành công</p>
                <p className="text-xs text-[#1E4752]/75 mt-0.5">
                  Email của bạn đã được xác nhận chính chủ. Vui lòng đăng nhập bên dưới.
                </p>
              </div>
            </div>
          )}

          {/* 30-Minute Spam Suspension Kickout Banner */}
          {suspensionBanner && suspensionBanner.suspendedUntilMs > nowTickMs && (
            <div
              role="alert"
              className="lux-scale-in mb-6 rounded-xl border-2 border-red-300 bg-red-50/95 p-4 text-sm text-red-950 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" strokeWidth={2} />
                <div className="flex-1 space-y-2">
                  <p className="font-bold text-red-900">
                    Tài khoản tạm ngưng trong 30 phút
                  </p>
                  <p className="font-medium leading-relaxed text-red-800">
                    {suspensionBanner.message}
                  </p>
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-white/90 border border-red-200 px-3 py-1.5 text-xs font-bold text-red-800 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-red-600 shrink-0" />
                    <span>
                      Thời gian mở khóa còn lại:{' '}
                      {(() => {
                        const sec = Math.max(
                          0,
                          Math.ceil((suspensionBanner.suspendedUntilMs - nowTickMs) / 1000),
                        );
                        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
                        const ss = String(sec % 60).padStart(2, '0');
                        return `${mm}:${ss}`;
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Contextual Error & Unverified Recovery State */}
          {error && (
            <div
              role="alert"
              className="lux-scale-in mb-6 rounded-xl border border-red-200 bg-red-50/80 p-4 text-sm text-red-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="flex-1 space-y-2.5">
                  <p className="font-medium leading-relaxed text-red-800">{error}</p>
                  {needsVerification && (
                    <Link
                      href={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                      className="lux-press inline-flex items-center gap-2 rounded-lg bg-[#1E4752] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#16363F] transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#E8A700]" strokeWidth={1.75} />
                      <span>Mở trang xác thực & nhận lại liên kết</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="lux-fade-up lux-stagger-1 space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <label
                htmlFor="customer-login-email"
                className="block text-sm font-semibold text-[#1E4752]"
              >
                Địa chỉ Email
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="customer-login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="tenban@gmail.com"
                  className="lux-input-field w-full rounded-xl border border-[#1E4752]/22 bg-white pl-10 pr-4 py-3 text-sm text-[#1E4752] placeholder-[#1E4752]/50 outline-none"
                  required
                />
              </div>
            </div>

            {/* Password Field with CapsLock Detection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="customer-login-password"
                  className="block text-sm font-semibold text-[#1E4752]"
                >
                  Mật khẩu
                </label>
                {capsLockOn && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                    <KeyRound className="h-3 w-3" strokeWidth={1.75} />
                    <span>Đang bật Caps Lock</span>
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="customer-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  onKeyUp={handleKeyModifiers}
                  onKeyDown={handleKeyModifiers}
                  onBlur={() => setCapsLockOn(false)}
                  placeholder="Nhập mật khẩu của bạn"
                  className="lux-input-field w-full rounded-xl border border-[#1E4752]/22 bg-white pl-10 pr-11 py-3 text-sm text-[#1E4752] placeholder-[#1E4752]/50 outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#1E4752]/60 hover:text-[#1E4752] hover:bg-[#1E4752]/5 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="lux-press group w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#1E4752] hover:bg-[#163841] py-3.5 px-5 text-sm font-bold text-white shadow-[0_12px_28px_-10px_rgba(30,71,82,0.45)] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-[#E8A700]" />
                  <span>Đang xác thực phiên...</span>
                </>
              ) : (
                <>
                  <span>Đăng nhập</span>
                  <ArrowRight
                    className="h-4 w-4 text-[#E8A700] transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={2}
                  />
                </>
              )}
            </button>
          </form>

          {/* Clean Secondary Action Block */}
          <div className="lux-fade-up lux-stagger-2 mt-8 pt-6 border-t border-[#1E4752]/12 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <span className="text-[#1E4752]/75">Chưa có tài khoản thành viên?</span>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 font-bold text-[#1E4752] hover:text-[#B88200] underline decoration-[#E8A700] decoration-2 underline-offset-4 transition-colors"
            >
              <span>Tạo tài khoản mới</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>
        </div>

        {/* Subtle Footer */}
        <footer className="text-xs text-[#1E4752]/60 flex items-center justify-between gap-4">
          <span>© 2026 Traveleke Hospitality</span>
          <Link href="/verify-email" className="hover:text-[#1E4752] transition-colors font-medium">
            Kiểm tra trạng thái xác thực email
          </Link>
        </footer>
      </main>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<AuthSplitSkeleton />}>
      <CustomerLoginForm />
    </Suspense>
  );
}
