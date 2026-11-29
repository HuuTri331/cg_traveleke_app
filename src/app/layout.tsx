import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Cormorant_Garamond, JetBrains_Mono } from 'next/font/google';
import './globals.css';

import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { CustomerAuthProvider } from '@/features/auth/context/CustomerAuthContext';
import { RealtimeProvider } from '@/features/realtime/RealtimeContext';
import ChatBox from '@/components/chat/ChatBox';

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
});

const cormorantDisplay = Cormorant_Garamond({
  subsets: ['latin', 'vietnamese'],
  display: 'swap',
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  display: 'swap',
  weight: ['500', '600', '700'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Traveleke — Bộ Sưu Tập Khách Sạn & Nghỉ Dưỡng Tuyển Chọn',
  description:
    'Nền tảng đặt phòng khách sạn, khu nghỉ dưỡng cao cấp và điều hành lưu trú chuẩn quốc tế.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      className={`${jakartaSans.variable} ${cormorantDisplay.variable} ${jetbrainsMono.variable} scroll-smooth`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="http://localhost:3001" />
        <link rel="dns-prefetch" href="http://localhost:3001" />
        <link rel="preconnect" href="https://images.unsplash.com" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
      </head>
      <body
        className={`${jakartaSans.className} min-h-dvh bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100`}
      >
        <AuthProvider>
          <CustomerAuthProvider>
            <ToastProvider>
              <RealtimeProvider>
                {children}
                <ChatBox />
              </RealtimeProvider>
            </ToastProvider>
          </CustomerAuthProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
