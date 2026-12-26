import type { RefundProgress, TicketCancellationItem } from '@/services/api/cancellation.api';

interface RefundSubject {
  cancellationStatus?: string | null;
  cancellationRefundAmount?: string | number | null;
  cancellationRefundProgress?: RefundProgress | null;
  paymentStatus?: string | null;
  ticketCancellations?: TicketCancellationItem[];
}

/** Chỉ `RECEIVED` mới được phép nói "đã hoàn tiền"; mọi mức còn lại là tiền CHƯA về tài khoản khách. */
export const REFUND_PROGRESS_LABEL: Record<RefundProgress, string> = {
  QUEUED: 'Đang gửi lệnh hoàn sang VNPay',
  PROCESSING: 'VNPay đang chuyển tiền, chưa về tài khoản khách',
  NEEDS_STAFF: 'Khách sạn đang tra cứu khoản hoàn với VNPay',
  RECEIVED: 'Tiền đã về tài khoản khách',
};

/** Tổng tiền hoàn của cả đơn (gồm các lần hủy lẻ) và tiền đã về đủ hay chưa. */
export function summarizeBookingRefund(booking: RefundSubject): {
  amount: number;
  received: boolean;
} {
  const approved = (booking.ticketCancellations || []).filter((c) => c.status === 'APPROVED');
  if (approved.length > 0) {
    return {
      amount: approved.reduce((total, c) => total + Number(c.refundAmount || 0), 0),
      received: approved.every(
        (c) => Number(c.refundAmount || 0) === 0 || isRefundReceived(c.refundProgress, booking),
      ),
    };
  }
  return {
    amount: Number(booking.cancellationRefundAmount || 0),
    received: isRefundReceived(booking.cancellationRefundProgress, booking),
  };
}

function isRefundReceived(
  progress: RefundProgress | null | undefined,
  booking: RefundSubject,
): boolean {
  // Đơn cũ hủy trước khi có sổ lệnh hoàn thì chỉ còn trạng thái giao dịch để đối chiếu
  return progress ? progress === 'RECEIVED' : booking.paymentStatus === 'REFUNDED';
}
