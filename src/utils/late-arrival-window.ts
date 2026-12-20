export const DEFAULT_FINAL_DAY_CHECKOUT_GRACE_MINUTES = 30;

export type ClientArrivalWindowPhase =
  | 'ALREADY_CHECKED_IN'
  | 'TERMINAL_CLOSED'
  | 'UNPAID_NOT_ELIGIBLE'
  | 'BEFORE_CHECKIN_KEEP_SCHEDULE'
  | 'ON_TIME_CHECKIN_WINDOW'
  | 'LATE_CHECKIN_ALLOWED'
  | 'PAST_FINAL_CUTOFF_BLOCK_CHECKIN_ALLOW_RELEASE';

export interface ClientArrivalWindowEvaluation {
  phase: ClientArrivalWindowPhase;
  checkInDate: Date;
  checkOutDate: Date;
  finalCutoffDate: Date;
  finalCutoffGraceMinutes: number;
  isBeforeCheckInTime: boolean;
  isOnTimeMinute: boolean;
  isLateArrival: boolean;
  lateMinutes: number;
  formattedDelay: string;
  canStandardCheckIn: boolean;
  canLateCheckIn: boolean;
  isBlockedPastCutoff: boolean;
  canReleaseToVacant: boolean;
  badgeText: string;
  statusDescription: string;
}

export function formatLateDelayHuman(lateMinutes: number): string {
  if (lateMinutes <= 0) return '0 phút';
  const days = Math.floor(lateMinutes / (24 * 60));
  const remAfterDays = lateMinutes % (24 * 60);
  const hours = Math.floor(remAfterDays / 60);
  const mins = remAfterDays % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ngày`);
  if (hours > 0) parts.push(`${hours} giờ`);
  if (mins > 0 && days === 0) parts.push(`${mins} phút`);
  else if (mins > 0 && days > 0 && hours === 0) parts.push(`${mins} phút`);

  return parts.join(' ') || `${lateMinutes} phút`;
}

/**
 * Đánh giá khung giờ nhận phòng chuẩn / nhận phòng trễ / hạn chót 12:30 ngày kết thúc kỳ lưu trú:
 * - Trước 14:00 (VD: 12:00, 12:30): Giữ nguyên lịch đã đặt, chưa tính trễ.
 * - Đúng 14:00 (14:00:00..14:00:59): Khung giờ nhận phòng tiêu chuẩn.
 * - Từ 14:01 trở đi (14:01, 16:00, 22:00, 09:00 sáng hôm sau...) đến 12:30 ngày hạn chót:
 *   Tính đến muộn (lateMinutes >= 1), cho phép làm thủ tục Check-in trễ / Nhận phòng trễ.
 * - Qua 12:30 ngày lưu trú hạn chót (now > checkOutAt + 30 phút) mà chưa từng nhận phòng:
 *   Tự động chặn nhận phòng và chuyển sang thủ tục Lễ tân Check-out hoàn trả phòng về trạng thái trống.
 */
export function evaluateClientArrivalWindow(
  booking: {
    checkInAt: string | Date;
    checkOutAt: string | Date;
    actualCheckInAt?: string | Date | null;
    status: string;
    paymentStatus?: string | null;
  },
  now: Date = new Date(),
  graceMinutes: number = DEFAULT_FINAL_DAY_CHECKOUT_GRACE_MINUTES,
): ClientArrivalWindowEvaluation {
  const checkInDate = new Date(booking.checkInAt);
  const checkOutDate = new Date(booking.checkOutAt);
  const safeGrace = graceMinutes >= 0 ? Math.floor(graceMinutes) : DEFAULT_FINAL_DAY_CHECKOUT_GRACE_MINUTES;
  const finalCutoffDate = new Date(checkOutDate.getTime() + safeGrace * 60 * 1000);

  const nowMs = now.getTime();
  const checkInMs = checkInDate.getTime();
  const finalCutoffMs = finalCutoffDate.getTime();
  const statusUpper = String(booking.status || '').toUpperCase();

  if (booking.actualCheckInAt || statusUpper === 'CHECKED_IN') {
    return {
      phase: 'ALREADY_CHECKED_IN',
      checkInDate,
      checkOutDate,
      finalCutoffDate,
      finalCutoffGraceMinutes: safeGrace,
      isBeforeCheckInTime: false,
      isOnTimeMinute: false,
      isLateArrival: false,
      lateMinutes: 0,
      formattedDelay: '0 phút',
      canStandardCheckIn: false,
      canLateCheckIn: false,
      isBlockedPastCutoff: false,
      canReleaseToVacant: false,
      badgeText: 'Đã nhận phòng',
      statusDescription: 'Khách đã hoàn tất thủ tục nhận phòng và đang lưu trú.',
    };
  }

  if (
    [
      'COMPLETED',
      'CANCELLED',
      'REJECTED',
      'CLOSED_NO_SHOW',
      'PAYMENT_PENDING',
      'PAYMENT_EXPIRED',
      'PAYMENT_FAILED',
      'PAYMENT_REVIEW',
    ].includes(statusUpper)
  ) {
    return {
      phase: 'TERMINAL_CLOSED',
      checkInDate,
      checkOutDate,
      finalCutoffDate,
      finalCutoffGraceMinutes: safeGrace,
      isBeforeCheckInTime: false,
      isOnTimeMinute: false,
      isLateArrival: false,
      lateMinutes: 0,
      formattedDelay: '0 phút',
      canStandardCheckIn: false,
      canLateCheckIn: false,
      isBlockedPastCutoff: statusUpper === 'CLOSED_NO_SHOW',
      canReleaseToVacant: false,
      badgeText:
        statusUpper === 'CLOSED_NO_SHOW' ? 'Đã đóng quá hạn & trả phòng trống' : statusUpper,
      statusDescription:
        statusUpper === 'CLOSED_NO_SHOW'
          ? 'Đơn quá hạn 12:30 ngày cuối không nhận phòng — Đã thu hồi và hoàn trả phòng về trạng thái trống.'
          : 'Đơn không ở trạng thái chờ nhận phòng.',
    };
  }

  // Nếu đơn PENDING nhưng chưa thanh toán (paymentStatus tồn tại và khác PAID) -> chưa đủ điều kiện check-in
  const isUnpaidPending =
    statusUpper === 'PENDING' &&
    booking.paymentStatus !== undefined &&
    booking.paymentStatus !== null &&
    String(booking.paymentStatus).toUpperCase() !== 'PAID';

  if (isUnpaidPending) {
    return {
      phase: 'UNPAID_NOT_ELIGIBLE',
      checkInDate,
      checkOutDate,
      finalCutoffDate,
      finalCutoffGraceMinutes: safeGrace,
      isBeforeCheckInTime: nowMs < checkInMs,
      isOnTimeMinute: false,
      isLateArrival: false,
      lateMinutes: 0,
      formattedDelay: '0 phút',
      canStandardCheckIn: false,
      canLateCheckIn: false,
      isBlockedPastCutoff: false,
      canReleaseToVacant: false,
      badgeText: 'Chưa thanh toán',
      statusDescription: 'Đơn chưa xác nhận thanh toán thành công nên chưa mở nhận phòng.',
    };
  }

  // 1. Trước giờ hiệu lực (VD: 12:00, 12:30 trước 14:00) -> Giữ nguyên lịch đã đặt!
  if (nowMs < checkInMs) {
    const checkInTimeStr = checkInDate.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      phase: 'BEFORE_CHECKIN_KEEP_SCHEDULE',
      checkInDate,
      checkOutDate,
      finalCutoffDate,
      finalCutoffGraceMinutes: safeGrace,
      isBeforeCheckInTime: true,
      isOnTimeMinute: false,
      isLateArrival: false,
      lateMinutes: 0,
      formattedDelay: '0 phút',
      canStandardCheckIn: true,
      canLateCheckIn: false,
      isBlockedPastCutoff: false,
      canReleaseToVacant: false,
      badgeText: `Giữ lịch (hiệu lực ${checkInTimeStr})`,
      statusDescription: `Chưa đến giờ hiệu lực (${checkInDate.toLocaleString('vi-VN')}) — Giữ nguyên lịch đặt phòng cho khách.`,
    };
  }

  const elapsedMinutes = Math.floor((nowMs - checkInMs) / 60000);
  const cutoffTimeStr = finalCutoffDate.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });

  // 2. Đúng phút 14:00 (0 <= elapsed < 1 phút)
  if (elapsedMinutes < 1 && nowMs <= finalCutoffMs) {
    return {
      phase: 'ON_TIME_CHECKIN_WINDOW',
      checkInDate,
      checkOutDate,
      finalCutoffDate,
      finalCutoffGraceMinutes: safeGrace,
      isBeforeCheckInTime: false,
      isOnTimeMinute: true,
      isLateArrival: false,
      lateMinutes: 0,
      formattedDelay: 'Đúng giờ',
      canStandardCheckIn: true,
      canLateCheckIn: false,
      isBlockedPastCutoff: false,
      canReleaseToVacant: false,
      badgeText: 'Đúng giờ nhận phòng',
      statusDescription: 'Đã tới giờ hiệu lực — Sẵn sàng làm thủ tục nhận phòng tiêu chuẩn.',
    };
  }

  const formattedDelay = formatLateDelayHuman(elapsedMinutes);

  // 3. Từ 14:01 trở đi cho tới 12:30 ngày hạn chót -> Tính trễ nhưng VẪN CHO CHECK-IN TRỄ!
  if (nowMs <= finalCutoffMs) {
    return {
      phase: 'LATE_CHECKIN_ALLOWED',
      checkInDate,
      checkOutDate,
      finalCutoffDate,
      finalCutoffGraceMinutes: safeGrace,
      isBeforeCheckInTime: false,
      isOnTimeMinute: false,
      isLateArrival: true,
      lateMinutes: elapsedMinutes,
      formattedDelay,
      canStandardCheckIn: false,
      canLateCheckIn: true,
      isBlockedPastCutoff: false,
      canReleaseToVacant: false,
      badgeText: `Trễ +${formattedDelay}`,
      statusDescription: `Khách đến muộn (+${formattedDelay}) · Vẫn cho phép Check-in trễ / Nhận phòng muộn tới ${cutoffTimeStr}.`,
    };
  }

  // 4. Đã qua 12:30 của ngày lưu trú hạn chót -> TỰ ĐỘNG CHẶN NHẬN PHÒNG & CHUYỂN QUA THỦ TỤC LỄ TÂN CHECK-OUT TRẢ PHÒNG TRỐNG!
  return {
    phase: 'PAST_FINAL_CUTOFF_BLOCK_CHECKIN_ALLOW_RELEASE',
    checkInDate,
    checkOutDate,
    finalCutoffDate,
    finalCutoffGraceMinutes: safeGrace,
    isBeforeCheckInTime: false,
    isOnTimeMinute: false,
    isLateArrival: true,
    lateMinutes: elapsedMinutes,
    formattedDelay,
    canStandardCheckIn: false,
    canLateCheckIn: false,
    isBlockedPastCutoff: true,
    canReleaseToVacant: true,
    badgeText: `Quá hạn ${cutoffTimeStr} · Chặn nhận phòng`,
    statusDescription: `Đã quá hạn chót ${cutoffTimeStr} mà khách không đến — Đã tự động khóa nhận phòng, lễ tân cần thực hiện Check-out hoàn trả phòng về trạng thái trống.`,
  };
}
