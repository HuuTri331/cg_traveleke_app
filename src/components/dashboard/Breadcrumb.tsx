'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbProps {
  pageTitle: string;
  description?: string;
  items?: BreadcrumbItem[];
  actions?: React.ReactNode;
}

export function Breadcrumb({
  pageTitle,
  description,
  items = [],
  actions,
}: BreadcrumbProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6">
      <div className="space-y-1">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
            <li>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Tổng quan</span>
              </Link>
            </li>
            {items.map((item, index) => (
              <li key={index} className="flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
                {item.href ? (
                  <Link
                    href={item.href}
                    className="text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 transition-colors"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">
                    {item.label}
                  </span>
                )}
              </li>
            ))}
            {items.length === 0 && (
              <li className="flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
                <span className="text-slate-800 dark:text-slate-200 font-semibold">
                  {pageTitle}
                </span>
              </li>
            )}
          </ol>
        </nav>

        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          {pageTitle}
        </h1>

        {description && (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-3xl">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
