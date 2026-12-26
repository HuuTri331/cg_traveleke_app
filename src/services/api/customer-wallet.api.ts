import { apiClient } from './client';

export interface CustomerWallet {
  currency: 'VND';
  availableBalance: number;
  /** Tiền đang giữ cho đơn chờ thanh toán. */
  heldAmount: number;
  /** Số tiền tối thiểu mỗi hóa đơn vẫn phải trả qua VNPay. */
  minGatewayPayment: number;
  usages: Array<{
    bookingId: string;
    amount: number;
    returnedAmount: number;
    status: 'HELD' | 'CAPTURED';
  }>;
}

export const customerWalletApi = {
  getMine: async (): Promise<CustomerWallet> => {
    const response = await apiClient.get('/customer-wallet/me');
    return response.data;
  },
};

/** Số tiền ví trừ được vào một hóa đơn; máy chủ tính lại và quyết định con số cuối cùng. */
export function walletAmountForInvoice(wallet: CustomerWallet | null, invoiceTotal: number): number {
  if (!wallet) return 0;
  return Math.max(0, Math.min(wallet.availableBalance, invoiceTotal - wallet.minGatewayPayment));
}
