import { ConciergeBell, Headset, LogIn, LogOut, type LucideIcon } from 'lucide-react';
import type { StaffScoreCriterion } from '@/services/api/analytics.api';

export interface StaffScoreCriterionMeta {
  id: StaffScoreCriterion;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  /** Màu dùng cho biểu đồ. */
  color: string;
  textClass: string;
  cardClass: string;
  chipClass: string;
}

/** 4 tiêu chí duy nhất dùng để chấm điểm lễ tân, theo đúng thứ tự hành trình của khách. */
export const STAFF_SCORE_CRITERIA_META: StaffScoreCriterionMeta[] = [
  {
    id: 'ONLINE_BOOKING_SUPPORT',
    label: 'Hỗ trợ khách đặt phòng online thành công',
    shortLabel: 'Đặt phòng online',
    icon: Headset,
    color: '#0284C7',
    textClass: 'text-sky-700 dark:text-sky-300',
    cardClass: 'border-sky-200/80 dark:border-sky-800/50 bg-sky-50/40 dark:bg-sky-950/20',
    chipClass: 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300',
  },
  {
    id: 'CHECK_IN',
    label: 'Hỗ trợ khách thực hiện check-in',
    shortLabel: 'Check-in',
    icon: LogIn,
    color: '#D97706',
    textClass: 'text-amber-700 dark:text-amber-300',
    cardClass: 'border-amber-200/80 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20',
    chipClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300',
  },
  {
    id: 'IN_STAY_SERVICE',
    label: 'Phục vụ khách trong thời gian lưu trú',
    shortLabel: 'Phục vụ lưu trú',
    icon: ConciergeBell,
    color: '#059669',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    cardClass:
      'border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/20',
    chipClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300',
  },
  {
    id: 'CHECK_OUT',
    label: 'Làm thủ tục check-out cho khách',
    shortLabel: 'Check-out',
    icon: LogOut,
    color: '#4F46E5',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    cardClass:
      'border-indigo-200/80 dark:border-indigo-800/50 bg-indigo-50/40 dark:bg-indigo-950/20',
    chipClass: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300',
  },
];
