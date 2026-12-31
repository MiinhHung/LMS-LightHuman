import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Không tìm thấy trang | Light Human Academy',
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5">
      <div className="max-w-md text-center">
        <h1 className="type-display text-[24px]">Không tìm thấy trang này</h1>
        <p className="mt-3 text-balance text-[15px] text-muted">
          Đường dẫn có thể đã đổi hoặc bị gõ nhầm.
        </p>
        <Link
          href="/"
          className="btn-primary mt-6 inline-flex h-11 items-center px-6 text-[15px]"
        >
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
