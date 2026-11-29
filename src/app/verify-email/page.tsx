'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import logo from '@/assets/image/logo.png';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { apiClient } from '@/services/api/client';
import {
  Mail,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  PencilLine,
} from 'lucide-react';

function VerifySkeleton() {
  return (
    <div className="luxury-site min-h-[100dvh] flex flex-col items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-[520px] rounded-3xl border border-[#1E4752]/12 p-8 sm:p-10 space-y-6">
        <div className="h-14 w-14 rounded-2xl mx-auto lux-shimmer" />
        <div className="space-y-2.5">
          <div className="h-7 w-64 mx-auto rounded-lg lux-shimmer" />
          <div className="h-4 w-80 mx-auto rounded-md lux-shimmer" />
        </div>
        <div className="h-24 w-full rounded-2xl lux-shimmer" />
        <div className="h-12 w-full rounded-xl lux-shimmer" />
      </div>
    </div>
  );
}

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { customer, isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();

  const tokenParam = searchParams.get('token') || '';
  const emailParam = searchParams.get('email') || '';
  const verifiedParam = searchParams.get('verified') === 'true';
  const initialError = searchParams.get('error') || '';

  const [inputEmail, setInputEmail] = useState(emailParam);
  const [isEditingEmail, setIsEditingEmail] = useState(!emailParam);
  const [status, setStatus] = useState<'IDLE' | 'VERIFYING' | 'SUCCESS' | 'ERROR'>(
    tokenParam ? 'VERIFYING' : verifiedParam ? 'SUCCESS' : initialError ? 'ERROR' : 'IDLE',
  );
  const [message, setMessage] = useState(
    verifiedParam ? 'Tài khoản của bạn đã được kích hoạt chính thức!' : initialError,
  );
  const [verifiedEmailResult, setVerifiedEmailResult] = useState(emailParam);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccessMsg, setResendSuccessMsg] = useState('');
  const [countdown, setCountdown] = useState(0);
  const submittedTokenRef = useRef<string | null>(null);

  // Chặn khách hàng đã đăng nhập và đã xác thực truy cập lại trang này
  useEffect(() => {
    if (!isCustomerLoading && isCustomerAuthenticated && customer?.isEmailVerified) {
      router.replace('/home');
    }
  }, [customer, isCustomerAuthenticated, isCustomerLoading, router]);

  // Bộ đếm ngược 60s cho nút gửi lại
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Tự động xác thực đúng 1 lần duy nhất nếu có token trên URL
  const verifyToken = useCallback(async (token: string) => {
    setStatus('VERIFYING');
    setMessage('');
    try {
      const res = await apiClient.post<{ success: boolean; message: string; email?: string }>(
        '/auth/verify-email',
        { token },
      );
      setStatus('SUCCESS');
      if (res.data.email) {
        setVerifiedEmailResult(res.data.email);
        setInputEmail(res.data.email);
      }
      setMessage(
        res.data.message || 'Xác thực tài khoản thành công! Tài khoản đã chuyển sang trạng thái hoạt động.',
      );
    } catch (err: unknown) {
      setStatus('ERROR');
      const typedErr = err as Error & { response?: { data?: { message?: string } } };
      const errorMsg =
        typedErr?.response?.data?.message ||
        (typedErr instanceof Error
          ? typedErr.message
          : 'Liên kết xác thực không hợp lệ hoặc đã hết hạn.');
      setMessage(errorMsg);
    }
  }, []);

  useEffect(() => {
    if (tokenParam && submittedTokenRef.current !== tokenParam) {
      submittedTokenRef.current = tokenParam;
      void verifyToken(tokenParam);
    }
  }, [tokenParam, verifyToken]);

  // Gửi lại link xác thực mới
  const handleResend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const targetEmail = (inputEmail || emailParam).trim();

    if (!targetEmail || !targetEmail.includes('@')) {
      setIsEditingEmail(true);
      setStatus('ERROR');
      setMessage('Vui lòng nhập chính xác địa chỉ Gmail bạn đã dùng để đăng ký.');
      return;
    }

    setIsResending(true);
    setResendSuccessMsg('');
    try {
      const res = await apiClient.post<{ success: boolean; message: string }>(
        '/auth/resend-verification',
        { email: targetEmail },
      );
      setStatus('IDLE');
      setMessage('');
      setIsEditingEmail(false);
      setResendSuccessMsg(
        res.data.message || 'Đã gửi liên kết xác thực mới vào hộp thư Gmail của bạn!',
      );
      setCountdown(60);
    } catch (err: unknown) {
      setStatus('ERROR');
      const typedErr = err as Error & { response?: { data?: { message?: string } } };
      const errorMsg =
        typedErr?.response?.data?.message ||
        (typedErr instanceof Error
          ? typedErr.message
          : 'Không thể gửi lại email vào lúc này. Vui lòng thử lại sau.');
      setMessage(errorMsg);
    } finally {
      setIsResending(false);
    }
  };

  if (isCustomerLoading || (isCustomerAuthenticated && customer?.isEmailVerified)) {
    return <VerifySkeleton />;
  }

  return (
    <div className="luxury-site min-h-[100dvh] flex flex-col justify-between bg-[#1E4752]/[0.02] px-4 py-8 sm:px-8">
      {/* Top Minimalist Header */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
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
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#1E4752]/80 hover:text-[#1E4752] hover:bg-[#1E4752]/5 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Về trang chủ</span>
        </Link>
      </header>

      {/* Center Verification Architectural Card */}
      <main className="w-full max-w-[540px] mx-auto my-8">
        <div className="lux-fade-up overflow-hidden rounded-3xl border border-[#1E4752]/14 bg-white shadow-[0_24px_56px_-18px_rgba(30,71,82,0.12)]">
          {/* Top Accent Hairline Bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#1E4752] via-[#E8A700] to-[#1E4752]" />

          <div className="p-7 sm:p-10">
            {/* STATE 1: VERIFYING */}
            {status === 'VERIFYING' && (
              <div className="text-center py-8 space-y-5">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1E4752]/[0.06] border border-[#1E4752]/12">
                  <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#1E4752]/20 border-t-[#E8A700]" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E4752] tracking-tight">
                    Đang xác thực hộp thư
                  </h1>
                  <p className="text-sm text-[#1E4752]/75 max-w-sm mx-auto leading-relaxed">
                    Hệ thống đang kiểm tra mã kích hoạt dùng một lần của bạn và mở khóa tài khoản...
                  </p>
                </div>
              </div>
            )}

            {/* STATE 2: VERIFIED SUCCESS */}
            {status === 'SUCCESS' && (
              <div className="lux-scale-in text-center py-4 space-y-6">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1E4752] text-[#E8A700] shadow-[0_12px_28px_-8px_rgba(30,71,82,0.45)]">
                  <CheckCircle2 className="h-8 w-8" strokeWidth={2} />
                </div>

                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E4752] tracking-tight">
                    Kích hoạt thành công!
                  </h1>
                  <p className="text-sm text-[#1E4752]/75 leading-relaxed max-w-md mx-auto">
                    {message}
                  </p>
                  {verifiedEmailResult && (
                    <p className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs font-semibold text-emerald-800 mt-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2} />
                      <span>{verifiedEmailResult} — Đã xác thực chính chủ</span>
                    </p>
                  )}
                </div>

                <div className="pt-2 space-y-3">
                  <Link
                    href="/customer-login?verified=true"
                    className="lux-press group w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E4752] hover:bg-[#163841] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_28px_-10px_rgba(30,71,82,0.45)] transition"
                  >
                    <span>Tiếp tục đến trang Đăng nhập</span>
                    <ArrowRight
                      className="h-4 w-4 text-[#E8A700] transition-transform duration-200 group-hover:translate-x-1"
                      strokeWidth={2}
                    />
                  </Link>
                  <Link
                    href="/home"
                    className="w-full inline-flex items-center justify-center rounded-xl border border-[#1E4752]/20 px-6 py-3 text-sm font-semibold text-[#1E4752] transition hover:bg-[#1E4752]/5"
                  >
                    Khám phá trang chủ trước
                  </Link>
                </div>
              </div>
            )}

            {/* STATE 3: AWAITING VERIFICATION OR TOKEN EXPIRED/ERROR */}
            {(status === 'IDLE' || status === 'ERROR') && (
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#1E4752] text-[#E8A700] shadow-xs">
                    <Mail className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <div className="space-y-1">
                    <h1 className="font-display text-2xl sm:text-[1.7rem] font-bold text-[#1E4752] leading-tight tracking-tight">
                      Xác nhận hộp thư Gmail
                    </h1>
                    <p className="text-sm text-[#1E4752]/75 leading-relaxed">
                      Tài khoản chỉ chính thức kích hoạt sau khi bạn nhấn vào liên kết xác thực được gửi về hộp thư.
                    </p>
                  </div>
                </div>

                {/* Error Alert */}
                {status === 'ERROR' && message && (
                  <div
                    role="alert"
                    className="lux-scale-in rounded-xl border border-red-200 bg-red-50/85 p-4 text-sm text-red-800 flex items-start gap-3"
                  >
                    <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
                    <span className="font-medium leading-relaxed">{message}</span>
                  </div>
                )}

                {/* Resend Success Banner */}
                {resendSuccessMsg && (
                  <div
                    role="status"
                    className="lux-scale-in rounded-xl border border-emerald-200 bg-emerald-50/85 p-4 text-sm text-emerald-900 flex items-start gap-3"
                  >
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" strokeWidth={2} />
                    <span className="font-medium leading-relaxed">{resendSuccessMsg}</span>
                  </div>
                )}

                {/* Interactive Recipient Box (Supports typing/changing email when missing from URL!) */}
                <div className="rounded-2xl border border-[#1E4752]/14 bg-[#1E4752]/[0.03] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E4752]/75">
                      Hộp thư nhận liên kết kích hoạt
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-100/80 text-amber-900 border border-amber-300/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                      Chờ khách xác nhận
                    </span>
                  </div>

                  {isEditingEmail || !inputEmail.trim() ? (
                    <div className="space-y-2">
                      <label htmlFor="verify-target-email" className="sr-only">
                        Nhập địa chỉ Gmail cần nhận lại liên kết xác thực
                      </label>
                      <div className="relative">
                        <Mail
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                          strokeWidth={1.75}
                        />
                        <input
                          id="verify-target-email"
                          type="email"
                          value={inputEmail}
                          onChange={(e) => setInputEmail(e.target.value)}
                          placeholder="Nhập địa chỉ Gmail đã đăng ký..."
                          className="lux-input-field w-full rounded-xl border border-[#1E4752]/24 bg-white pl-10 pr-4 py-2.5 text-sm text-[#1E4752] placeholder-[#1E4752]/50 outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-bold text-[#1E4752] truncate">
                        {inputEmail}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingEmail(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4752]/75 hover:text-[#1E4752] shrink-0 cursor-pointer"
                      >
                        <PencilLine className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Nhập email khác</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* 3-Step Concise Activation Guide + Direct Open Gmail Shortcut */}
                <div className="rounded-2xl border border-[#1E4752]/12 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="space-y-1">
                      <span className="font-bold text-[#1E4752] tabular-nums">Bước 1</span>
                      <p className="text-[#1E4752]/75 leading-relaxed">
                        Mở hộp thư Gmail của bạn (kiểm tra cả mục Quảng cáo / Thư rác).
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="font-bold text-[#1E4752] tabular-nums">Bước 2</span>
                      <p className="text-[#1E4752]/75 leading-relaxed">
                        Tìm thư từ <strong>Traveleke Support</strong> gửi trong vòng 24 giờ qua.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="font-bold text-[#1E4752] tabular-nums">Bước 3</span>
                      <p className="text-[#1E4752]/75 leading-relaxed">
                        Nhấn nút <strong>Xác Thực Tài Khoản Ngay</strong> để kích hoạt.
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#1E4752]/10 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#1E4752]/68">Mở nhanh hộp thư trên trình duyệt:</span>
                    <a
                      href="https://mail.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4752]/[0.06] hover:bg-[#1E4752]/12 px-3 py-1.5 text-xs font-bold text-[#1E4752] transition-colors"
                    >
                      <span>Mở Gmail</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#B88200]" strokeWidth={1.75} />
                    </a>
                  </div>
                </div>

                {/* Primary Resend CTA & Secondary Navigation */}
                <div className="space-y-3.5">
                  <button
                    type="button"
                    onClick={() => void handleResend()}
                    disabled={isResending || countdown > 0}
                    className={`lux-press w-full inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition ${
                      countdown > 0
                        ? 'bg-[#1E4752]/[0.07] text-[#1E4752]/55 cursor-not-allowed border border-[#1E4752]/12'
                        : 'bg-[#1E4752] text-white shadow-[0_12px_28px_-10px_rgba(30,71,82,0.45)] hover:bg-[#163841] cursor-pointer'
                    }`}
                  >
                    {isResending ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-[#E8A700]" />
                        <span>Đang gửi lại liên kết...</span>
                      </>
                    ) : countdown > 0 ? (
                      <>
                        <Clock className="h-4 w-4" strokeWidth={1.75} />
                        <span className="tabular-nums">Có thể gửi lại sau {countdown}s</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 text-[#E8A700]" strokeWidth={1.75} />
                        <span>Gửi lại liên kết xác thực mới</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between text-xs pt-3 border-t border-[#1E4752]/12">
                    <Link
                      href="/customer-login"
                      className="inline-flex items-center gap-1 font-semibold text-[#1E4752] hover:text-[#B88200] transition-colors"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Quay về Đăng nhập</span>
                    </Link>
                    <Link
                      href="/register"
                      className="font-semibold text-[#1E4752]/75 hover:text-[#1E4752] transition-colors"
                    >
                      Đăng ký bằng Gmail khác
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Support Footer */}
      <footer className="w-full max-w-5xl mx-auto text-center sm:flex sm:items-center sm:justify-between text-xs text-[#1E4752]/65 gap-2">
        <span>© 2026 Traveleke Hospitality</span>
        <span>
          Cần trợ giúp kích hoạt? Liên hệ{' '}
          <a
            href="mailto:dangquangminhdn76@gmail.com"
            className="text-[#1E4752] font-semibold underline decoration-[#E8A700] underline-offset-2 hover:text-[#B88200]"
          >
            dangquangminhdn76@gmail.com
          </a>
        </span>
      </footer>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifySkeleton />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
