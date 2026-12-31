import React from 'react';
import { btnSecondarySm } from './ui';

/** Under a list that the API returns page by page; nothing when it all fits on one page. */
export function Pager({
  page,
  limit,
  total,
  onPage,
}: {
  page: number;
  limit: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <nav
      aria-label="Phân trang"
      className="flex items-center justify-between gap-3 border-t border-line px-5 py-3"
    >
      <p className="text-[14px] tabular-nums text-muted">
        Trang {page}/{pages}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className={btnSecondarySm}
        >
          Trang trước
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className={btnSecondarySm}
        >
          Trang sau
        </button>
      </div>
    </nav>
  );
}
