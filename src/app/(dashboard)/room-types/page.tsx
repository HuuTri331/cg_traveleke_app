'use client';

import React, { useState } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { HOTEL_TYPES } from '@/lib/constants';
import { Layers, Eye } from 'lucide-react';

export default function RoomTypesPage() {
  const [selectedType, setSelectedType] = useState<(typeof HOTEL_TYPES)[number] | null>(null);

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Danh Mục Loại Hình Lưu Trú"
        description="Chuẩn phân loại cơ sở lưu trú áp dụng thống nhất trên công cụ tìm kiếm khách hàng và quản trị danh mục"
        items={[{ label: 'Danh mục lưu trú' }, { label: 'Loại hình cơ sở' }]}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Danh mục chuẩn phân loại cơ sở lưu trú
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {HOTEL_TYPES.length} phân loại hệ thống
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
              <tr>
                <th className="px-5 py-3">ID</th>
                <th className="px-5 py-3">Mã định danh</th>
                <th className="px-5 py-3">Tên loại hình</th>
                <th className="px-5 py-3">Mô tả áp dụng</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {HOTEL_TYPES.map((t) => (
                <tr
                  key={t.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-5 py-3.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    #{t.id}
                  </td>
                  <td className="px-5 py-3.5 font-mono font-bold text-brand-700 dark:text-brand-300">
                    {t.code}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                    {t.name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 max-w-md">
                    {t.description}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="success" dot>
                      Đang áp dụng
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setSelectedType(t)}
                    >
                      Xem
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={!!selectedType}
        onClose={() => setSelectedType(null)}
        title={selectedType?.name || 'Chi tiết loại hình'}
        maxWidth="md"
      >
        {selectedType && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Mã định danh</span>
                <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedType.code}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Trạng thái</span>
                <div className="mt-1">
                  <Badge variant="success" dot>
                    Đang áp dụng
                  </Badge>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Mô tả tiêu chuẩn</span>
              <p className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                {selectedType.description}
              </p>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setSelectedType(null)}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
