'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

/** The part of the Navigation API used here; TypeScript's DOM types do not have it yet. */
interface TraverseEvent extends Event {
  navigationType: string;
  destination: { url: string; key: string };
}
interface NavigationApi extends EventTarget {
  traverseTo: (key: string) => unknown;
}

const QUESTION = {
  title: 'Rời trang khi chưa lưu?',
  confirmLabel: 'Rời trang',
  cancelLabel: 'Ở lại',
  tone: 'danger',
} as const;

/** Links that open here and lead away from this page; the others leave the work untouched. */
function leavesPage(link: HTMLAnchorElement, event: MouseEvent): boolean {
  const opensElsewhere =
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    link.target === '_blank' ||
    link.hasAttribute('download');
  return (
    !opensElsewhere &&
    link.origin === window.location.origin &&
    link.pathname !== window.location.pathname
  );
}

/**
 * Asks before unsaved work is lost: closing or reloading the tab, a link to another page, or the
 * Back button. Browsers without the Navigation API cannot hold back the Back button.
 * `message` says what would be lost.
 */
export function useLeaveGuard(active: boolean, message: string) {
  const { confirm } = useConfirmDialog();
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    let leaving = false;
    const question = { ...QUESTION, message };

    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving) event.preventDefault();
    };

    const onClick = async (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a');
      if (!link || !leavesPage(link, event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!(await confirm(question))) return;
      leaving = true;
      router.push(link.pathname + link.search + link.hash);
    };

    const navigation = (window as { navigation?: NavigationApi }).navigation;
    const onNavigate = async (event: Event) => {
      const { navigationType, destination, cancelable } =
        event as TraverseEvent;
      if (navigationType !== 'traverse' || !cancelable || leaving) return;
      if (new URL(destination.url).pathname === window.location.pathname)
        return;
      event.preventDefault();
      if (!(await confirm(question))) return;
      leaving = true;
      navigation?.traverseTo(destination.key);
    };

    window.addEventListener('beforeunload', onUnload);
    // On window and in the capture phase, to run before the click handler of next/link
    window.addEventListener('click', onClick, true);
    navigation?.addEventListener('navigate', onNavigate);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('click', onClick, true);
      navigation?.removeEventListener('navigate', onNavigate);
    };
  }, [active, message, confirm, router]);
}
