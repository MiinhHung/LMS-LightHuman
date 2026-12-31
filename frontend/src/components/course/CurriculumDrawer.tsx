'use client';

import React, { useEffect, useRef } from 'react';
import { X } from '@phosphor-icons/react';

/**
 * Course contents on small screens. A native modal <dialog> gives focus trapping, Escape and
 * an inert page behind it.
 */
export function CurriculumDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="curriculum-drawer-title"
      onClose={onClose}
      onClick={(e) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (e.target === ref.current) onClose();
      }}
      className="drawer-left m-0 h-dvh max-h-none w-[min(360px,88vw)] max-w-none bg-wash p-0 text-body"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-4 pr-2">
          <h2
            id="curriculum-drawer-title"
            className="text-[16px] font-semibold"
          >
            Nội dung khóa học
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <X size={20} />
          </button>
        </div>
        <div data-curriculum-scroll className="min-h-0 flex-1 overflow-y-auto">
          {open && children}
        </div>
      </div>
    </dialog>
  );
}
