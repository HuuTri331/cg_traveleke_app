'use client';

import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import {
  customerWalletApi,
  walletAmountForInvoice,
  type CustomerWallet,
} from '@/services/api/customer-wallet.api';

const vnd = (amount: number) => `${Math.round(amount).toLocaleString('vi-VN')} ₫`;

/**
 * Ví chỉ là phần tiện thêm: không tải được thì trang đặt phòng vẫn dùng bình thường, không trừ ví.
 * Đổi `refreshKey` để tải lại số dư.
 */
export function useCustomerWallet(enabled: boolean, refreshKey?: unknown): CustomerWallet | null {
  const [wallet, setWallet] = useState<CustomerWallet | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    customerWalletApi
      .getMine()
      .then((data) => {
        if (active) setWallet(data);
      })
      .catch(() => {
        if (active) setWallet(null);
      });
    return () => {
      active = false;
    };
  }, [enabled, refreshKey]);
  return enabled ? wallet : null;
}

export function WalletBalanceCard({ wallet }: { wallet: CustomerWallet | null }) {
  if (!wallet || (wallet.availableBalance === 0 && wallet.heldAmount === 0)) return null;
  return (
    <section
      aria-label="Số dư ví"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/[0.03] px-5 py-4 text-[#1E4752]"
    >
      <div className="flex min-w-0 items-start gap-3">
        <Wallet aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <h2 className="text-sm font-bold">Số dư ví</h2>
          <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-[#1E4752]/75">
            Tiền giảm giá được cộng thêm sau khi bạn đã thanh toán. Dùng để giảm hóa đơn của lần đặt
            phòng tiếp theo.
          </p>
          {wallet.heldAmount > 0 && (
            <p className="mt-1 text-xs font-semibold">
              Đang giữ {vnd(wallet.heldAmount)} cho đơn chờ thanh toán.
            </p>
          )}
        </div>
      </div>
      <strong className="text-xl font-extrabold tabular-nums">{vnd(wallet.availableBalance)}</strong>
    </section>
  );
}

export function WalletPaymentOption({
  wallet,
  invoiceTotal,
  checked,
  disabled,
  onChange,
}: {
  wallet: CustomerWallet | null;
  invoiceTotal: number;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const amount = walletAmountForInvoice(wallet, invoiceTotal);
  if (!wallet || amount <= 0) return null;
  const left = wallet.availableBalance - amount;
  return (
    <div className="space-y-2 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/[0.03] p-3 text-xs text-[#1E4752]">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 shrink-0 accent-[#1E4752]"
        />
        <span className="flex-1">
          <span className="block font-bold">Dùng số dư ví</span>
          <span className="text-[#1E4752]/75">Bạn đang có {vnd(wallet.availableBalance)}</span>
        </span>
        <strong className="shrink-0 tabular-nums">{checked ? `-${vnd(amount)}` : vnd(0)}</strong>
      </label>
      {checked && (
        <div aria-live="polite" className="space-y-1 border-t border-[#1E4752]/15 pt-2">
          <div className="flex items-center justify-between gap-3 text-sm font-bold">
            <span>Còn trả qua VNPay</span>
            <span className="tabular-nums">{vnd(invoiceTotal - amount)}</span>
          </div>
          {left > 0 && (
            <p className="text-[#1E4752]/75">
              VNPay cần giao dịch từ {vnd(wallet.minGatewayPayment)} trở lên, nên {vnd(left)} còn lại
              vẫn nằm trong ví.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
