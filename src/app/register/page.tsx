'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import logo from '@/assets/image/logo.png';
import resortBanner from '@/assets/image/banner2.png';
import { apiClient } from '@/services/api/client';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { DatePicker } from '@/components/ui/DatePicker';
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Lock,
  Ban,
  Clock,
  AlertCircle,
  CheckCircle2,
  User,
  Mail,
  Eye,
  EyeOff,
  X,
  Phone,
  Camera,
  ShieldCheck,
  KeyRound,
  Check,
} from 'lucide-react';

const LOCKOUT_KEY = 'traveleke_register_lockout';

interface StoredLockout {
  lockedUntil: number;
  tier: 1 | 2;
  message: string;
}

interface InitialLockoutState {
  isLocked: boolean;
  tier: 1 | 2;
  message: string;
  remainingSeconds: number;
}

function readInitialLockout(): InitialLockoutState {
  if (typeof window === 'undefined') {
    return { isLocked: false, tier: 1, message: '', remainingSeconds: 0 };
  }
  const storedStr = window.localStorage.getItem(LOCKOUT_KEY);
  if (!storedStr) {
    return { isLocked: false, tier: 1, message: '', remainingSeconds: 0 };
  }
  try {
    const stored = JSON.parse(storedStr) as StoredLockout;
    const now = Date.now();
    if (stored.lockedUntil > now) {
      return {
        isLocked: true,
        tier: stored.tier || 1,
        message:
          stored.message || 'Bạn tạm thời bị khóa do vi phạm nhập thông tin hoặc email không có thật.',
        remainingSeconds: Math.ceil((stored.lockedUntil - now) / 1000),
      };
    }
    window.localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    window.localStorage.removeItem(LOCKOUT_KEY);
  }
  return { isLocked: false, tier: 1, message: '', remainingSeconds: 0 };
}

function RegisterSplitSkeleton() {
  return (
    <div className="luxury-site min-h-[100dvh] grid lg:grid-cols-12 bg-white">
      <div className="hidden lg:block lg:col-span-5 bg-[#1E4752] relative overflow-hidden">
        <div className="absolute inset-0 lux-shimmer opacity-30" />
      </div>
      <div className="lg:col-span-7 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[480px] space-y-5">
          <div className="h-10 w-36 rounded-lg lux-shimmer" />
          <div className="h-8 w-60 rounded-lg lux-shimmer" />
          <div className="h-12 w-full rounded-xl lux-shimmer" />
          <div className="h-12 w-full rounded-xl lux-shimmer" />
          <div className="h-12 w-full rounded-xl lux-shimmer" />
          <div className="h-12 w-full rounded-xl lux-shimmer" />
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();

  // Đã đăng nhập thành công mà cố tình vào lại trang đăng ký -> Đá thẳng về trang chủ (/home)
  useEffect(() => {
    if (!isCustomerLoading && isCustomerAuthenticated) {
      router.replace('/home');
    }
  }, [isCustomerLoading, isCustomerAuthenticated, router]);

  // Form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER' | ''>('');

  // Avatar
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isValidatingEmail, setIsValidatingEmail] = useState(false);
  const [emailVerifiedClean, setEmailVerifiedClean] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  // Lockout / Anti-spam state (khởi tạo đồng bộ tránh cascading render)
  const [lockoutState, setLockoutState] = useState<InitialLockoutState>(readInitialLockout);
  const { isLocked, tier: lockoutTier, message: lockoutMessage, remainingSeconds } = lockoutState;

  // Bộ đếm ngược thời gian khóa từng giây
  useEffect(() => {
    if (!isLocked || remainingSeconds <= 0) return;

    const interval = setInterval(() => {
      setLockoutState((prev) => {
        if (prev.remainingSeconds <= 1) {
          if (typeof window !== 'undefined') {
            window.localStorage.removeItem(LOCKOUT_KEY);
          }
          return { isLocked: false, tier: 1, message: '', remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isLocked, remainingSeconds]);

  const formatRemainingTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const applyLockout = useCallback((tier: 1 | 2, lockedUntil: number, message: string) => {
    const remaining = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 1000));
    setLockoutState({
      isLocked: true,
      tier,
      message,
      remainingSeconds: remaining,
    });

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LOCKOUT_KEY, JSON.stringify({ lockedUntil, tier, message }));
    }
  }, []);

  // Đánh giá độ mạnh mật khẩu trực quan theo thời gian thực
  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: '', color: 'bg-[#1E4752]/15' };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10 || (/[a-z]/.test(password) && /[A-Z]/.test(password))) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 1) return { score: 1, label: 'Cơ bản (nên thêm chữ hoa & số)', color: 'bg-amber-500' };
    if (score === 2) return { score: 2, label: 'Khá tốt', color: 'bg-[#E8A700]' };
    if (score === 3) return { score: 3, label: 'Mạnh', color: 'bg-emerald-600' };
    return { score: 4, label: 'Rất mạnh & an toàn cao', color: 'bg-[#1E4752]' };
  }, [password]);

  // Kiểm tra email & họ tên trực tiếp với backend (chặn từ ngữ thô tục / email ảo / DNS MX)
  const checkEmailValidity = async (
    targetEmail: string,
    isPreview = false,
  ): Promise<boolean> => {
    if (isLocked) return false;
    const trimmed = targetEmail.trim();
    if (!trimmed || !trimmed.includes('@')) return false;

    setIsValidatingEmail(true);
    try {
      await apiClient.post('/auth/validate-email', {
        email: trimmed,
        fullName: fullName.trim() || undefined,
        preview: isPreview,
      });
      setError('');
      setEmailVerifiedClean(true);
      return true;
    } catch (err: unknown) {
      setEmailVerifiedClean(false);
      const typedErr = err as Error & {
        locked?: boolean;
        tier?: 1 | 2;
        lockedUntil?: number;
        response?: {
          data?: {
            locked?: boolean;
            tier?: 1 | 2;
            lockedUntil?: number;
            message?: string;
          };
        };
      };
      const data = typedErr?.response?.data;
      if (data?.locked || typedErr?.locked) {
        const tier = (data?.tier || typedErr?.tier || 1) as 1 | 2;
        const until =
          data?.lockedUntil ||
          typedErr?.lockedUntil ||
          Date.now() + (tier === 2 ? 36000000 : 600000);
        const msg =
          data?.message || typedErr?.message || 'Thông tin hoặc Gmail không có thực! Bạn bị tạm khóa.';
        applyLockout(tier, until, msg);
      } else {
        setError(data?.message || typedErr.message || 'Địa chỉ email không hợp lệ.');
      }
      return false;
    } finally {
      setIsValidatingEmail(false);
    }
  };

  const handleEmailBlur = async () => {
    if (!email.trim() || isLocked) return;
    await checkEmailValidity(email, true);
  };

  const processSelectedAvatar = (file?: File | null) => {
    if (!file || isLocked) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh đại diện định dạng JPG, PNG hoặc WEBP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Kích thước ảnh đại diện không được vượt quá 5MB.');
      return;
    }
    setError('');
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processSelectedAvatar(e.target.files?.[0]);
  };

  const handleAvatarDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    processSelectedAvatar(e.dataTransfer.files?.[0]);
  };

  const handleKeyModifiers = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  // Chuyển từ Bước 1 sang Bước 2
  const handleNextStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLocked) return;

    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Vui lòng điền đầy đủ Họ tên, Gmail và Mật khẩu bắt buộc.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    const isValid = await checkEmailValidity(email, false);
    if (!isValid) return;

    setStep(2);
  };

  // Submit toàn bộ form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLocked) return;

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('fullName', fullName.trim());
      formData.append('email', email.trim());
      formData.append('password', password);
      if (phone.trim()) formData.append('phone', phone.trim());
      if (address.trim()) formData.append('address', address.trim());
      if (dateOfBirth) formData.append('dateOfBirth', dateOfBirth);
      if (gender) formData.append('gender', gender);
      if (avatarFile) formData.append('avatar', avatarFile);

      await apiClient.post('/auth/register', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSuccessMsg(
        'Đăng ký hồ sơ thành công! Liên kết kích hoạt đã được gửi tới Gmail của bạn. Đang chuyển tới trang xác thực...',
      );
      setTimeout(() => {
        router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
      }, 1200);
    } catch (err: unknown) {
      const typedErr = err as Error & {
        locked?: boolean;
        tier?: 1 | 2;
        lockedUntil?: number;
        response?: {
          data?: {
            locked?: boolean;
            tier?: 1 | 2;
            lockedUntil?: number;
            message?: string | string[];
          };
        };
      };
      const data = typedErr?.response?.data;
      if (data?.locked || typedErr?.locked) {
        const tier = (data?.tier || typedErr?.tier || 1) as 1 | 2;
        const until =
          data?.lockedUntil ||
          typedErr?.lockedUntil ||
          Date.now() + (tier === 2 ? 36000000 : 600000);
        const rawMsg = data?.message;
        const msg =
          (typeof rawMsg === 'string' ? rawMsg : undefined) ||
          typedErr?.message ||
          'Phát hiện thông tin hoặc email không hợp lệ!';
        applyLockout(tier, until, msg);
      } else {
        const msg =
          data?.message ||
          (typedErr instanceof Error ? typedErr.message : 'Đăng ký thất bại, vui lòng thử lại.');
        setError(Array.isArray(msg) ? msg.join('. ') : msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const genderOptions: Array<{ value: 'MALE' | 'FEMALE' | 'OTHER'; label: string }> = [
    { value: 'MALE', label: 'Nam' },
    { value: 'FEMALE', label: 'Nữ' },
    { value: 'OTHER', label: 'Khác' },
  ];

  const inputClass = `lux-input-field w-full rounded-xl border border-[#1E4752]/22 px-4 py-3 text-sm text-[#1E4752] placeholder-[#1E4752]/50 outline-none ${
    isLocked ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'bg-white'
  }`;

  const labelClass = 'block text-sm font-semibold text-[#1E4752]';

  if (isCustomerLoading || isCustomerAuthenticated) {
    return <RegisterSplitSkeleton />;
  }

  return (
    <div className="luxury-site min-h-[100dvh] grid lg:grid-cols-12 bg-white">
      {/* Left Column — Editorial Sanctuary Backdrop & Live Onboarding Journey */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#1E4752] p-12 xl:p-14 flex-col justify-between">
        <div className="absolute inset-0 overflow-hidden">
          <Image
            src={resortBanner}
            alt="Khu nghỉ dưỡng cao cấp Traveleke"
            fill
            priority
            sizes="42vw"
            className="object-cover object-center lux-photo-drift"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#112A31]/96 via-[#1E4752]/78 to-[#132F37]/60" />
          <div className="absolute inset-6 border border-white/12 rounded-2xl pointer-events-none" />
        </div>

        {/* Top Return Link */}
        <div className="relative z-10 flex items-center justify-between">
          <Link
            href="/home"
            className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 backdrop-blur-md px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#E8A700]" strokeWidth={1.75} />
            <span>Về trang chủ</span>
          </Link>
          <span className="text-xs font-medium text-white/80 tabular-nums">
            Bước {step}/2
          </span>
        </div>

        {/* Bottom Contextual Story & 2-Stage Live Progress */}
        <div className="relative z-10 space-y-7">
          <div className="space-y-3">
            <h1 className="font-display text-3xl xl:text-[2.4rem] font-semibold text-white leading-[1.15] tracking-tight">
              Khởi tạo đặc quyền <em className="italic font-normal text-[#F5C451] pr-1">nghỉ dưỡng</em> chính chủ.
            </h1>
            <p className="text-sm text-white/85 leading-relaxed max-w-[42ch]">
              Mỗi tài khoản Traveleke được bảo vệ bằng xác thực hộp thư thực tế nhằm đảm bảo an toàn tuyệt đối cho mọi giao dịch đặt phòng.
            </p>
          </div>

          {/* Live Architectural Stepper */}
          <div className="space-y-3 pt-4 border-t border-white/15">
            <div
              className={`flex items-start gap-3.5 rounded-xl p-3.5 transition-colors ${
                step === 1
                  ? 'bg-white/12 border border-[#E8A700]/45'
                  : 'bg-white/[0.05] border border-white/10'
              }`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                  step > 1
                    ? 'bg-[#E8A700] text-[#1E4752]'
                    : 'bg-white text-[#1E4752]'
                }`}
              >
                {step > 1 ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : '1'}
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Định danh & Bảo mật Gmail</p>
                <p className="text-xs text-white/75 mt-0.5">
                  Kiểm tra hộp thư Gmail thực tế và thiết lập mật khẩu an toàn.
                </p>
              </div>
            </div>

            <div
              className={`flex items-start gap-3.5 rounded-xl p-3.5 transition-colors ${
                step === 2
                  ? 'bg-white/12 border border-[#E8A700]/45'
                  : 'bg-white/[0.04] border border-white/10 opacity-80'
              }`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                  step === 2
                    ? 'bg-[#E8A700] text-[#1E4752]'
                    : 'bg-white/20 text-white'
                }`}
              >
                2
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Hồ sơ lưu trú & Kích hoạt</p>
                <p className="text-xs text-white/75 mt-0.5">
                  Bổ sung thông tin liên hệ lễ tân và nhận thư kích hoạt một chạm.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-white/75">
            <ShieldCheck className="h-4 w-4 text-[#E8A700] shrink-0" strokeWidth={1.75} />
            <span>Tài khoản chỉ kích hoạt sau khi bạn xác nhận liên kết trong Gmail.</span>
          </div>
        </div>
      </aside>

      {/* Right Column — Clean Interactive Registration Form */}
      <main className="lg:col-span-7 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 xl:px-20 bg-white overflow-y-auto">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <Link href="/home" className="inline-flex items-center gap-2 group">
            <Image
              src={logo}
              alt="Traveleke"
              className="h-10 sm:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              priority
            />
          </Link>
          <p className="text-xs sm:text-sm text-[#1E4752]/75">
            Đã có tài khoản?{' '}
            <Link
              href="/customer-login"
              className="font-bold text-[#1E4752] hover:text-[#B88200] underline decoration-[#E8A700] decoration-2 underline-offset-4 transition-colors"
            >
              Đăng nhập
            </Link>
          </p>
        </div>

        {/* Form Core */}
        <div className="w-full max-w-[490px] mx-auto my-auto py-6">
          <div className="lux-fade-up mb-6">
            <h2 className="font-display text-3xl font-bold text-[#1E4752] tracking-tight leading-tight">
              Tạo tài khoản thành viên
            </h2>
            <p className="mt-1.5 text-sm text-[#1E4752]/75">
              {step === 1
                ? 'Nhập họ tên và địa chỉ Gmail chính chủ để bắt đầu.'
                : 'Hoàn thiện thông tin liên hệ đặt phòng (có thể cập nhật sau).'}
            </p>
          </div>

          {/* Interactive Step Tabs */}
          <div className="lux-fade-up lux-stagger-1 mb-6 grid grid-cols-2 gap-2.5 p-1 rounded-xl bg-[#1E4752]/[0.05] border border-[#1E4752]/10">
            <button
              type="button"
              disabled={isLocked || isLoading}
              onClick={() => setStep(1)}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-bold transition-all cursor-pointer ${
                step === 1
                  ? 'bg-white text-[#1E4752] shadow-xs border border-[#1E4752]/12'
                  : 'text-[#1E4752]/70 hover:text-[#1E4752]'
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[11px] tabular-nums ${
                  step > 1 ? 'bg-[#E8A700] text-[#1E4752]' : 'bg-[#1E4752] text-white'
                }`}
              >
                {step > 1 ? <Check className="h-3 w-3" strokeWidth={2.5} /> : '1'}
              </span>
              <span>1. Tài khoản & Gmail</span>
            </button>

            <button
              type="button"
              disabled={step === 1 || isLocked || isLoading}
              onClick={() => {
                if (step === 2) setStep(2);
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-bold transition-all ${
                step === 2
                  ? 'bg-white text-[#1E4752] shadow-xs border border-[#1E4752]/12'
                  : 'text-[#1E4752]/45 cursor-not-allowed'
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[11px] tabular-nums ${
                  step === 2 ? 'bg-[#1E4752] text-white' : 'bg-[#1E4752]/20 text-[#1E4752]/70'
                }`}
              >
                2
              </span>
              <span>2. Hồ sơ & Ảnh đại diện</span>
            </button>
          </div>

          {/* Authoritative Anti-Spam Lockout Panel (Calm, crisp, tabular-nums countdown) */}
          {isLocked && (
            <div
              role="alert"
              className="lux-scale-in mb-6 rounded-2xl border border-red-300 bg-red-50/90 p-5 text-red-950 shadow-[0_12px_28px_-12px_rgba(220,38,38,0.2)]"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                  <Ban className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-xs text-red-800 bg-red-100 border border-red-200 px-2.5 py-0.5 rounded-md">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-ping" />
                      {lockoutTier === 2 ? 'Khóa bảo vệ 10 giờ' : 'Tạm khóa bảo vệ 10 phút'}
                    </span>
                  </div>
                  <p className="text-sm font-medium leading-relaxed text-red-900">
                    {lockoutMessage}
                  </p>
                  <div className="inline-flex items-center gap-2 rounded-lg bg-white border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-800 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-red-600 shrink-0" strokeWidth={1.75} />
                    <span>Mở khóa sau:</span>
                    <span className="text-sm font-bold text-red-700">
                      {formatRemainingTime(remainingSeconds)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Inline Error & Success Feedback */}
          {error && !isLocked && (
            <div
              role="alert"
              className="lux-scale-in mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/85 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span className="leading-relaxed font-medium">{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="lux-scale-in mb-5 flex items-start gap-3 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/[0.04] px-4 py-3.5 text-sm text-[#1E4752]"
            >
              <CheckCircle2 className="h-5 w-5 text-[#E8A700] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span className="leading-relaxed font-medium">{successMsg}</span>
            </div>
          )}

          <form onSubmit={step === 1 ? handleNextStep : handleSubmit} className="space-y-4">
            {step === 1 ? (
              <div className="lux-fade-up space-y-4">
                {/* Full name */}
                <div className="space-y-1.5">
                  <label htmlFor="register-fullname" className={labelClass}>
                    Họ và tên <span className="text-[#B88200]">*</span>
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="register-fullname"
                      name="fullName"
                      type="text"
                      disabled={isLocked}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Ví dụ: Nguyễn Hoàng Long"
                      className={`${inputClass} pl-10`}
                      spellCheck={false}
                      autoComplete="name"
                      autoCorrect="off"
                      autoCapitalize="words"
                      required
                    />
                  </div>
                </div>

                {/* Email with live DNS & Gmail verification state */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="register-email" className={labelClass}>
                      Địa chỉ Gmail chính chủ <span className="text-[#B88200]">*</span>
                    </label>
                    {isValidatingEmail ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4752]/75">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#E8A700] border-t-transparent" />
                        <span>Đang đối soát DNS...</span>
                      </span>
                    ) : emailVerifiedClean && email.trim() ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2} />
                        <span>Email hợp lệ</span>
                      </span>
                    ) : null}
                  </div>
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      disabled={isLocked}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailVerifiedClean(false);
                        if (error) setError('');
                      }}
                      onBlur={handleEmailBlur}
                      placeholder="tenban@gmail.com"
                      className={`${inputClass} pl-10 ${
                        emailVerifiedClean && email.trim() ? 'border-emerald-500/60 pr-10' : ''
                      }`}
                      required
                    />
                    {emailVerifiedClean && email.trim() && !isValidatingEmail && (
                      <CheckCircle2
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600 pointer-events-none"
                        strokeWidth={2}
                      />
                    )}
                  </div>
                  <p className="text-xs text-[#1E4752]/68 leading-relaxed">
                    Hệ thống tự động gửi liên kết xác thực về hộp thư này và từ chối mọi email ảo hoặc ngôn từ vi phạm.
                  </p>
                </div>

                {/* Password + Strength Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="register-password" className={labelClass}>
                      Mật khẩu <span className="text-[#B88200]">*</span>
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
                      id="register-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      disabled={isLocked}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      onKeyUp={handleKeyModifiers}
                      onKeyDown={handleKeyModifiers}
                      onBlur={() => setCapsLockOn(false)}
                      placeholder="Tối thiểu 6 ký tự"
                      className={`${inputClass} pl-10 pr-11`}
                      required
                    />
                    <button
                      type="button"
                      disabled={isLocked}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#1E4752]/60 hover:text-[#1E4752] hover:bg-[#1E4752]/5 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>

                  {/* 4-Bar Password Strength Meter */}
                  {password.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((level) => (
                          <div
                            key={level}
                            className={`h-1 rounded-full transition-colors duration-200 ${
                              passwordStrength.score >= level
                                ? passwordStrength.color
                                : 'bg-[#1E4752]/12'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-[#1E4752]/70 font-medium">
                        Độ an toàn mật khẩu: <span className="text-[#1E4752] font-semibold">{passwordStrength.label}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Confirm password */}
                <div className="space-y-1.5">
                  <label htmlFor="register-confirm-password" className={labelClass}>
                    Xác nhận mật khẩu <span className="text-[#B88200]">*</span>
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="register-confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      disabled={isLocked}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Nhập lại chính xác mật khẩu"
                      className={`${inputClass} pl-10 pr-11`}
                      required
                    />
                    <button
                      type="button"
                      disabled={isLocked}
                      aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                      onClick={() => setShowConfirmPassword((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#1E4752]/60 hover:text-[#1E4752] hover:bg-[#1E4752]/5 transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                  {confirmPassword && password !== confirmPassword && (
                    <p className="text-xs text-red-600 font-medium flex items-center gap-1.5 pt-0.5">
                      <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" strokeWidth={1.75} />
                      <span>Mật khẩu xác nhận chưa khớp.</span>
                    </p>
                  )}
                  {confirmPassword && password === confirmPassword && password.length >= 6 && (
                    <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5 pt-0.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" strokeWidth={2} />
                      <span>Mật khẩu xác nhận đã khớp.</span>
                    </p>
                  )}
                </div>

                {/* Next Step Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isLocked || isValidatingEmail}
                    className={`lux-press group w-full flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white transition-all ${
                      isLocked
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-[#1E4752] hover:bg-[#163841] shadow-[0_12px_28px_-10px_rgba(30,71,82,0.45)] cursor-pointer'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <Lock className="h-4 w-4" strokeWidth={1.75} />
                        <span className="tabular-nums">
                          Tạm khóa ({formatRemainingTime(remainingSeconds)})
                        </span>
                      </>
                    ) : isValidatingEmail ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-[#E8A700]" />
                        <span>Đang xác minh hộp thư Gmail...</span>
                      </>
                    ) : (
                      <>
                        <span>Tiếp tục hoàn thiện hồ sơ</span>
                        <ArrowRight
                          className="h-4 w-4 text-[#E8A700] transition-transform duration-200 group-hover:translate-x-1"
                          strokeWidth={2}
                        />
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="lux-fade-up space-y-4">
                {/* Interactive Drag-and-Drop Avatar Studio */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!isLocked) setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleAvatarDrop}
                  className={`flex items-center gap-4 rounded-2xl border border-dashed p-4 transition-colors ${
                    isDragOver
                      ? 'border-[#E8A700] bg-[#E8A700]/8'
                      : 'border-[#1E4752]/22 bg-[#1E4752]/[0.02]'
                  }`}
                >
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => fileInputRef.current?.click()}
                      className={`group relative h-20 w-20 overflow-hidden rounded-full bg-white flex items-center justify-center ring-2 ring-[#E8A700]/50 shadow-sm transition ${
                        isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:ring-[#E8A700]'
                      }`}
                    >
                      {avatarPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatarPreview} alt="Ảnh đại diện xem trước" className="h-full w-full object-cover" />
                      ) : (
                        <Camera className="h-7 w-7 text-[#1E4752]/65 group-hover:text-[#1E4752] transition-colors" strokeWidth={1.75} />
                      )}
                    </button>
                    {avatarPreview && !isLocked && (
                      <button
                        type="button"
                        aria-label="Xóa ảnh đại diện đã chọn"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview(null);
                        }}
                        className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xs hover:bg-red-700 transition cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-[#1E4752]">
                      Ảnh đại diện cá nhân <span className="text-xs font-normal text-[#1E4752]/65">(Tùy chọn)</span>
                    </p>
                    <p className="text-xs text-[#1E4752]/70 leading-relaxed">
                      Kéo thả ảnh vào đây hoặc{' '}
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => fileInputRef.current?.click()}
                        className="font-bold text-[#1E4752] underline decoration-[#E8A700] decoration-2 underline-offset-2 hover:text-[#B88200] cursor-pointer"
                      >
                        chọn tệp từ máy
                      </button>
                      . Hỗ trợ JPG, PNG, WEBP tối đa 5MB.
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isLocked}
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </div>

                {/* Phone */}
                <div className="space-y-1.5">
                  <label htmlFor="register-phone" className={labelClass}>
                    Số điện thoại liên hệ <span className="text-xs font-normal text-[#1E4752]/65">(Hỗ trợ check-in nhanh)</span>
                  </label>
                  <div className="relative">
                    <Phone
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="register-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      disabled={isLocked}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0901234567"
                      className={`${inputClass} pl-10 tabular-nums`}
                    />
                  </div>
                </div>

                {/* Address */}
                <div className="space-y-1.5">
                  <label className={labelClass} htmlFor="register-address">
                    Địa chỉ liên hệ
                  </label>
                  <div className="relative">
                    <MapPin
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E4752]/60 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="register-address"
                      name="address"
                      type="text"
                      disabled={isLocked}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Số nhà, tên đường, quận/huyện, tỉnh/thành phố"
                      className={`${inputClass} pl-10`}
                      spellCheck={false}
                      autoComplete="street-address"
                      autoCorrect="off"
                      autoCapitalize="words"
                    />
                  </div>
                </div>

                {/* Date of birth & Tactile Gender Pills */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className={labelClass}>Ngày sinh</label>
                    <DatePicker
                      disabled={isLocked}
                      value={dateOfBirth}
                      onChange={(val) => setDateOfBirth(val)}
                      maxDate={new Date().toISOString().split('T')[0]}
                      placeholder="dd/mm/yyyy"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className={labelClass}>Giới tính</span>
                    <div className="grid grid-cols-3 gap-2">
                      {genderOptions.map((o) => {
                        const selected = gender === o.value;
                        return (
                          <button
                            key={o.value}
                            type="button"
                            disabled={isLocked}
                            onClick={() => setGender(selected ? '' : o.value)}
                            className={`lux-press rounded-xl border py-3 text-xs font-bold transition-all cursor-pointer ${
                              selected
                                ? 'border-[#1E4752] bg-[#1E4752] text-white shadow-xs'
                                : 'border-[#1E4752]/20 bg-white text-[#1E4752]/80 hover:border-[#1E4752]/45 hover:text-[#1E4752]'
                            }`}
                          >
                            {o.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Step 2 Actions */}
                <div className="flex items-center gap-3 pt-3">
                  <button
                    type="button"
                    disabled={isLocked || isLoading}
                    onClick={() => setStep(1)}
                    className="lux-press inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#1E4752]/22 px-5 py-3.5 text-sm font-semibold text-[#1E4752] transition hover:bg-[#1E4752]/5 disabled:opacity-50 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                    <span>Quay lại</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isLocked || isLoading}
                    className={`lux-press flex-1 flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white transition-all ${
                      isLocked
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-[#1E4752] hover:bg-[#163841] shadow-[0_12px_28px_-10px_rgba(30,71,82,0.45)] cursor-pointer'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <Lock className="h-4 w-4 text-white" strokeWidth={1.75} />
                        <span className="tabular-nums">
                          Tạm khóa ({formatRemainingTime(remainingSeconds)})
                        </span>
                      </>
                    ) : isLoading ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-[#E8A700]" />
                        <span>Đang khởi tạo & gửi thư xác thực...</span>
                      </>
                    ) : (
                      <>
                        <span>Hoàn tất & Nhận thư xác thực</span>
                        <ArrowRight className="h-4 w-4 text-[#E8A700]" strokeWidth={2} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Bottom Support Note */}
        <footer className="text-xs text-[#1E4752]/60 flex items-center justify-between gap-4 pt-4">
          <span>© 2026 Traveleke Hospitality</span>
          <span>Bảo mật chuẩn Opaque Token & DNS MX</span>
        </footer>
      </main>
    </div>
  );
}
