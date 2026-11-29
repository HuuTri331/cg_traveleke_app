'use client';

import React from 'react';

interface LuxurySectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  className?: string;
  action?: React.ReactNode;
}

export default function LuxurySectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  className = '',
  action,
}: LuxurySectionHeaderProps) {
  const isCenter = align === 'center';

  return (
    <div
      className={`mb-8 md:mb-10 ${
        isCenter
          ? 'text-center max-w-2xl mx-auto'
          : 'flex flex-col md:flex-row md:items-end md:justify-between gap-4'
      } ${className}`}
    >
      <div className={isCenter ? 'space-y-2.5' : 'space-y-2 max-w-2xl'}>
        {eyebrow && (
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E4752]/75 select-none">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8A700]" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>
        )}
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1E4752] tracking-tight leading-[1.12] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm sm:text-base text-[#1E4752]/75 leading-relaxed max-w-[65ch]">
            {subtitle}
          </p>
        )}
      </div>
      {action && !isCenter && <div className="shrink-0">{action}</div>}
    </div>
  );
}
