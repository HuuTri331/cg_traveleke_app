import type { OrderTicketItem } from '@/services/api/orders-checkin.api';

/**
 * Hạn chót khóa hủy đối với ĐƠN ĐẶT PHÒNG ĐÃ THANH TOÁN: 2 tiếng trước giờ Check-in.
 * - Còn trên 2 tiếng trước giờ Check-in (VD: còn 1 ngày) và chưa Check-in -> Cho phép gửi yêu cầu hủy & hoàn tiền.
 * - Chỉ còn từ 2 tiếng trở xuống trước giờ Check-in, đã Check-in (kể cả 1 vé trong đoàn / Check-in sớm),
 *   Check-in muộn, tới giờ nhưng khách không chịu Check-in (No-show), hoặc đang trong kỳ lưu trú -> CHẶN TUYỆT ĐỐI.
 */
export const PAID_CANCELLATION_CUTOFF_HOURS = 2;
export const PAID_CANCELLATION_CUTOFF_MS =
  PAID_CANCELLATION_CUTOFF_HOURS * 60 * 60 * 1000;

export type ClientPaidCancellationBlockCode =
  | 'ALREADY_CANCELLED_OR_REJECTED'
  | 'COMPLETED_STAY'
  | 'LATE_CHECKED_IN'
  | 'ALREADY_CHECKED_IN'
  | 'NO_SHOW_UNARRIVED'
  | 'IN_STAY_PERIOD'
  | 'PAST_CHECKIN_OR_STAY'
  | 'WITHIN_2H_BEFORE_CHECKIN'
  | 'INVALID_PAID_STATUS';

export interface ClientPaidCancellationSubject {
  status: string;
  checkInAt: string;
  checkOutAt?: string | null;
  actualCheckInAt?: string | null;
  actualCheckOutAt?: string | null;
  lateCheckInRecoveredAt?: string | null;
  noShowAt?: string | null;
  noShowClosedAt?: string | null;
  orderTickets?: OrderTicketItem[] | null;
}

export interface ClientPaidCancellationEvaluation {
  canCancelPaidOrder: boolean;
  blockCode: ClientPaidCancellationBlockCode | null;
  shortLockBadge: string | null;
  reasonMessage: string | null;
  cutoffDate: Date | null;
}

const CHECKED_IN_TICKET_STATES = new Set<string>([
  'CHECKED_IN',
  'ARRIVED_WAITING_CLEANING',
  'CHECKED_OUT',
]);

export function evaluateClientPaidCancellationEligibility(
  booking: ClientPaidCancellationSubject,
  nowDate: Date = new Date(),
): ClientPaidCancellationEvaluation {
  const nowMs = nowDate.getTime();
  const checkInMs = new Date(booking.checkInAt).getTime();
  const checkOutMs = booking.checkOutAt
    ? new Date(booking.checkOutAt).getTime()
    : NaN;
  const cutoffDate = Number.isNaN(checkInMs)
    ? null
    : new Date(checkInMs - PAID_CANCELLATION_CUTOFF_MS);

  if (booking.status === 'CANCELLED' || booking.status === 'REJECTED') {
    return {
      canCancelPaidOrder: false,
      blockCode: 'ALREADY_CANCELLED_OR_REJECTED',
      shortLockBadge: null,
      reasonMessage: 'Đơn đặt phòng này đã hủy bỏ hoặc từ chối.',
      cutoffDate,
    };
  }

  if (booking.status === 'COMPLETED' || Boolean(booking.actualCheckOutAt)) {
    return {
      canCancelPaidOrder: false,
      blockCode: 'COMPLETED_STAY',
      shortLockBadge: 'Đã hoàn tất lưu trú • Không thể hủy',
      reasonMessage:
        'Đơn đặt phòng đã hoàn tất kỳ lưu trú và trả phòng nên không được phép hủy đơn.',
      cutoffDate,
    };
  }

  if (Boolean(booking.lateCheckInRecoveredAt)) {
    return {
      canCancelPaidOrder: false,
      blockCode: 'LATE_CHECKED_IN',
      shortLockBadge: 'Đã Check-in muộn • Không thể hủy',
      reasonMessage:
        'Hóa đơn này đã thực hiện thủ tục Check-in muộn và bước vào kỳ lưu trú nên không được phép hủy đơn đặt phòng.',
      cutoffDate,
    };
  }

  const hasCheckedInTicket = Array.isArray(booking.orderTickets)
    ? booking.orderTickets.some(
        (tk) =>
          Boolean(tk?.checkedInAt) ||
          (tk?.ticketStatus
            ? CHECKED_IN_TICKET_STATES.has(String(tk.ticketStatus))
            : false),
      )
    : false;

  if (
    booking.status === 'CHECKED_IN' ||
    Boolean(booking.actualCheckInAt) ||
    hasCheckedInTicket
  ) {
    return {
      canCancelPaidOrder: false,
      blockCode: 'ALREADY_CHECKED_IN',
      shortLockBadge: 'Đã làm thủ tục Check-in • Không thể hủy',
      reasonMessage:
        'Hóa đơn đặt phòng này đã thực hiện thủ tục Check-in nhận phòng (đã sang trạng thái lưu trú) nên không được phép hủy đơn.',
      cutoffDate,
    };
  }

  if (
    booking.status === 'NO_SHOW' ||
    booking.status === 'CLOSED_NO_SHOW' ||
    Boolean(booking.noShowAt) ||
    Boolean(booking.noShowClosedAt)
  ) {
    return {
      canCancelPaidOrder: false,
      blockCode: 'NO_SHOW_UNARRIVED',
      shortLockBadge: 'Đã tới giờ nhận phòng (Chưa Check-in) • Không thể hủy',
      reasonMessage:
        'Đơn đặt phòng đã tới thời gian Check-in nhưng chưa có lượt nhận phòng (đang giữ phòng chờ đến muộn / vắng mặt) nên không được phép hủy đơn.',
      cutoffDate,
    };
  }

  if (!Number.isNaN(checkInMs)) {
    if (
      nowMs >= checkInMs &&
      (Number.isNaN(checkOutMs) || nowMs <= checkOutMs)
    ) {
      return {
        canCancelPaidOrder: false,
        blockCode: 'IN_STAY_PERIOD',
        shortLockBadge: 'Đang trong kỳ lưu trú • Không thể hủy',
        reasonMessage:
          'Đơn đặt phòng đang trong thời gian kỳ lưu trú (kể cả khi khách Check-in muộn hoặc chưa tới nhận phòng) nên không được phép hủy đơn.',
        cutoffDate,
      };
    }

    if (!Number.isNaN(checkOutMs) && nowMs > checkOutMs) {
      return {
        canCancelPaidOrder: false,
        blockCode: 'PAST_CHECKIN_OR_STAY',
        shortLockBadge: 'Đã qua kỳ lưu trú • Không thể hủy',
        reasonMessage:
          'Đơn đặt phòng đã qua thời gian nhận phòng và kết thúc kỳ lưu trú nên không được phép hủy đơn.',
        cutoffDate,
      };
    }

    if (checkInMs - nowMs <= PAID_CANCELLATION_CUTOFF_MS) {
      return {
        canCancelPaidOrder: false,
        blockCode: 'WITHIN_2H_BEFORE_CHECKIN',
        shortLockBadge: `Sát giờ Check-in (≤ ${PAID_CANCELLATION_CUTOFF_HOURS}h) • Khóa hủy đơn`,
        reasonMessage: `Chỉ còn từ ${PAID_CANCELLATION_CUTOFF_HOURS} tiếng trở xuống là tới giờ Check-in nên hệ thống đã khóa hủy đơn đặt phòng. Đơn đã thanh toán chỉ được phép hủy khi còn trên ${PAID_CANCELLATION_CUTOFF_HOURS} tiếng trước giờ Check-in.`,
        cutoffDate,
      };
    }
  }

  if (booking.status !== 'PENDING' && booking.status !== 'CONFIRMED') {
    return {
      canCancelPaidOrder: false,
      blockCode: 'INVALID_PAID_STATUS',
      shortLockBadge: null,
      reasonMessage: 'Trạng thái đơn hiện tại không cho phép hủy hoàn tiền.',
      cutoffDate,
    };
  }

  return {
    canCancelPaidOrder: true,
    blockCode: null,
    shortLockBadge: null,
    reasonMessage: null,
    cutoffDate,
  };
}
