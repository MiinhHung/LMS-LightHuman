import type { Metadata, Viewport } from 'next';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import { BookIntro } from '@/components/brand/BookIntro';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import { AuthProvider } from '@/lib/auth-context';
import './globals.css';

// Brand typefaces, as used on the Light Human website.
const archivo = Archivo({
  subsets: ['latin', 'vietnamese'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-jbmono',
  weight: ['400', '500', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Light Human Academy — Đào tạo nội bộ',
  description:
    'Nền tảng đào tạo nội bộ Light Human: hội nhập văn hóa, lộ trình Headhunter và lớp Training.',
  icons: {
    icon: '/images/logo-stacked.jpg',
  },
};

export const viewport: Viewport = {
  themeColor: '#0d1a3d',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${archivo.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-paper text-body">
        <BookIntro />
        <AuthProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
