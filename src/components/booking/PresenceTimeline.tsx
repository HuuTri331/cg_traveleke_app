'use client';

import React, { useEffect, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  LogOut,
  Ban,
  BellRing,
  User,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import {
  bookingPresenceApi,
  BookingPresenceEventItem,
  PresenceEventType,
} from '@/services/api/booking-presence.api';

interface PresenceTimelineProps {
  bookingId: string;
}

export function PresenceTimeline({ bookingId }: PresenceTimelineProps) {
  const [events, setEvents] = useState<BookingPresenceEventItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchTimeline = async () => {
      await Promise.resolve();
      if (isMounted) setLoading(true);
      try {
        const res = await bookingPresenceApi.getTimeline(bookingId);
        if (isMounted) {
          setEvents(res.data || []);
        }
      } catch (err) {
        console.error('Failed to fetch presence timeline', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (bookingId) {
      fetchTimeline();
    }

    return () => {
      isMounted = false;
    };
  }, [bookingId]);

  if (loading) {
    return (
      <div className="space-y-3 py-2">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="h-20 w-full rounded-xl ops-skeleton" />
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Chưa có sự kiện hiện diện nào được ghi nhận cho đơn đặt này.
      </div>
    );
  }

  const getEventBadge = (type: PresenceEventType) => {
    switch (type) {
      case 'ARRIVAL_CONFIRMED':
        return {
          icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
          title: 'Nhận phòng tại quầy (Check-in)',
          bgColor: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60',
          textColor: 'text-emerald-800 dark:text-emerald-300',
        };
      case 'LATE_CHECK_IN_RECOVERED':
        return {
          icon: <RotateCcw className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />,
          title: 'Khôi phục nhận phòng muộn',
          bgColor: 'bg-brand-50/70 dark:bg-brand-950/30 border-brand-200 dark:border-brand-800/60',
          textColor: 'text-brand-800 dark:text-brand-300',
        };
      case 'NO_SHOW_MARKED':
        return {
          icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />,
          title: 'Đánh dấu khách vắng mặt chưa nhận phòng',
          bgColor: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60',
          textColor: 'text-amber-800 dark:text-amber-300',
        };
      case 'DEPARTURE_CONFIRMED':
        return {
          icon: <LogOut className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />,
          title: 'Trả phòng hoàn tất (Check-out)',
          bgColor: 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/60',
          textColor: 'text-sky-800 dark:text-sky-300',
        };
      case 'NO_SHOW_CLOSED':
        return {
          icon: <Ban className="h-3.5 w-3.5 text-slate-500" />,
          title: 'Đóng kỳ vắng mặt (Hết thời gian lưu trú)',
          bgColor: 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700',
          textColor: 'text-slate-700 dark:text-slate-300',
        };
      case 'LATE_ARRIVAL_NOTICED':
        return {
          icon: <BellRing className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />,
          title: 'Khách báo dự kiến đến muộn',
          bgColor: 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700',
          textColor: 'text-slate-800 dark:text-slate-200',
        };
      default:
        return {
          icon: <Clock className="h-3.5 w-3.5 text-slate-500" />,
          title: 'Ghi nhận sự kiện lưu trú',
          bgColor: 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700',
          textColor: 'text-slate-700 dark:text-slate-300',
        };
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800 space-y-3.5">
        {events.map((ev) => {
          const badge = getEventBadge(ev.eventType);
          return (
            <div key={ev.id} className="relative">
              <div className="absolute -left-6 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs">
                {badge.icon}
              </div>

              <div className={`rounded-xl border p-3.5 text-xs transition-all ${badge.bgColor}`}>
                <div className="flex items-center justify-between flex-wrap gap-2 pb-1.5 border-b border-slate-200/60 dark:border-slate-700/60">
                  <span className={`font-bold ${badge.textColor}`}>{badge.title}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                    {new Date(ev.occurredAt).toLocaleString('vi-VN')}
                  </span>
                </div>

                <div className="pt-2 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                    <span className="flex items-center gap-1">
                      {ev.actorType === 'SYSTEM' ? (
                        <>
                          <ShieldCheck className="h-3 w-3 text-brand-600 dark:text-brand-400" />
                          <span>Hệ thống tự động</span>
                        </>
                      ) : (
                        <>
                          <User className="h-3 w-3 text-brand-600 dark:text-brand-400" />
                          <span>Nhân sự #{ev.actorId || 'N/A'}</span>
                        </>
                      )}
                    </span>

                    {ev.lateMinutes !== null && ev.lateMinutes !== undefined && ev.lateMinutes > 0 && (
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        · Muộn {ev.lateMinutes} phút
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                      <span>[{ev.fromStatus}</span>
                      <ArrowRight className="h-2.5 w-2.5" />
                      <span>{ev.toStatus}]</span>
                    </span>
                  </div>

                  {ev.reason && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 bg-white/80 dark:bg-slate-900/70 p-2 rounded-lg border border-slate-200/70 dark:border-slate-800">
                      {ev.reason}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
