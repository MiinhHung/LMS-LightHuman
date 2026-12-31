import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Bricolage_Grotesque } from 'next/font/google';
import { Theme } from '@astryxdesign/core/theme';
import { themes, defaultThemeSlug } from '@/astryx-themes';
import { LogoIntro } from '@/components/brand/LogoIntro';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import { AuthProvider } from '@/lib/auth-context';
import './globals.css';
import { cn } from '@/lib/utils';

// Every family must ship a Vietnamese subset: without it, accented letters fall
// back to another font in the middle of a word.
// Text, controls and figures. Not a variable font, so each weight is listed.
const beVietnam = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

// Headings (.type-display).
const bricolage = Bricolage_Grotesque({
  subsets: ['latin', 'vietnamese'],
  axes: ['opsz'],
  variable: '--font-bricolage',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Light Human Academy — Đào tạo nội bộ',
  description:
    'Nền tảng đào tạo nội bộ Light Human: hội nhập văn hóa, lộ trình Headhunter và lớp Training.',
  icons: {
    icon: [{ url: '/images/favicon.ico', sizes: 'any' }],
    apple: '/images/apple-touch-icon.png',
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
    <html
      lang="vi"
      data-theme="light"
      className={cn(beVietnam.variable, bricolage.variable)}
    >
      <body className="min-h-screen bg-paper text-body">
        <Theme theme={themes[defaultThemeSlug]} mode="light">
          <LogoIntro />
          <AuthProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </AuthProvider>
        </Theme>
      </body>
    </html>
  );
}
