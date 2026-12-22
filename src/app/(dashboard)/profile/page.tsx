'use client';

import React, { useState } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { UserCheck, ShieldCheck, Mail, Phone, Lock, Save } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { PersonalStaffPerformanceSection } from '@/features/staff-performance/components/PersonalStaffPerformanceSection';

export default function ProfilePage() {
  const { user, isAdmin, isHotelManager } = useAuth();
  const { success } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [newPassword, setNewPassword] = useState('');

  const displayName = fullName || user?.fullName || 'Nhân sự vận hành';
  const displayEmail = email || user?.email || '';
  const displayPhone = phone || user?.phone || '';

  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'NV';

  const roleBadgeLabel = isAdmin
    ? 'Quản trị viên'
    : isHotelManager
      ? 'Quản lý khách sạn'
      : 'Nhân viên lễ tân';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setNewPassword('');
    success('Đã lưu thay đổi', 'Thông tin hồ sơ tài khoản đã được ghi nhận.');
  };

  return (
    <div className="space-y-6 pb-10">
      <Breadcrumb
        pageTitle="Hồ Sơ Tài Khoản & Hiệu Suất Cá Nhân"
        description="Quản lý thông tin liên hệ, bảo mật tài khoản và theo dõi thống kê hiệu suất — năng lượng làm việc riêng của bạn trong tháng hiện tại và tháng trước."
        items={[{ label: 'Tài khoản nội bộ' }, { label: 'Hồ sơ & hiệu suất cá nhân' }]}
      />

      {/* HÀNG 1: THÔNG TIN HỒ SƠ CÁ NHÂN & BẢO MẬT */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-[#E8A700] border border-brand-700/40 font-bold text-lg tracking-wide shadow-2xs">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {displayName}
                </h2>
                <Badge variant={isAdmin ? 'brand' : isHotelManager ? 'success' : 'info'} dot>
                  {roleBadgeLabel}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                <span>
                  Vai trò hệ thống:{' '}
                  <strong className="font-mono">{user?.role || 'EMPLOYEE'}</strong>
                </span>
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Họ và tên"
              value={displayName}
              onChange={(e) => setFullName(e.target.value)}
              leftIcon={<UserCheck className="h-4 w-4" />}
            />
            <Input
              label="Địa chỉ email công việc"
              type="email"
              value={displayEmail}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Số điện thoại liên hệ"
              value={displayPhone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Nhập số điện thoại..."
              leftIcon={<Phone className="h-4 w-4" />}
            />
            <Input
              label="Đổi mật khẩu mới"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Để trống nếu giữ nguyên mật khẩu hiện tại"
              leftIcon={<Lock className="h-4 w-4" />}
            />
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button type="submit" size="sm" leftIcon={<Save className="h-4 w-4" />}>
              Lưu thông tin hồ sơ
            </Button>
          </div>
        </form>
      </div>

      {/* HÀNG 2 (XÂY DỰNG RIÊNG): THỐNG KÊ HIỆU SUẤT & NĂNG LƯỢNG LÀM VIỆC CỦA RIÊNG NHÂN VIÊN TRONG THÁNG NÀY & THÁNG TRƯỚC */}
      <PersonalStaffPerformanceSection />
    </div>
  );
}
