'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/ui/layout';
import { useAuth } from '@/lib/auth-context';
import { ProfileTab } from '@/components/settings/ProfileTab';
import { SecurityTab } from '@/components/settings/SecurityTab';
import { AccountSidebar } from '@/components/settings/AccountSidebar';

type TabKey = 'ho-so' | 'bao-mat';

// Each tab has its own hash so a link such as /profile#bao-mat opens the right tab.
const TABS: { id: TabKey; label: string }[] = [
  { id: 'ho-so', label: 'Hồ sơ cá nhân' },
  { id: 'bao-mat', label: 'Bảo mật' },
];

const tabFromHash = (): TabKey =>
  typeof window !== 'undefined' && window.location.hash === '#bao-mat'
    ? 'bao-mat'
    : 'ho-so';

/**
 * Account settings page (layout ported from MKT-LightHuman's SettingsPage):
 * underline tabs on the left, account summary column on the right.
 */
export default function ProfilePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabKey>('ho-so');

  useEffect(() => {
    const sync = () => setTab(tabFromHash());
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const selectTab = (id: TabKey) => {
    setTab(id);
    const { pathname, search } = window.location;
    window.history.replaceState(
      null,
      '',
      `${pathname}${search}${id === 'ho-so' ? '' : `#${id}`}`,
    );
  };

  return (
    <AppShell>
      <PageHeader
        title="Cài đặt tài khoản"
        description="Thông tin cá nhân, mật khẩu và phiên đăng nhập của bạn."
      >
        <div
          role="tablist"
          aria-label="Cài đặt tài khoản"
          className="flex gap-6 overflow-x-auto border-b border-line"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => selectTab(t.id)}
                className={`-mb-px h-10 whitespace-nowrap border-b-2 px-1 text-[14px] transition-colors ${
                  active
                    ? 'border-gold font-semibold text-ink'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </PageHeader>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div role="tabpanel" className="min-w-0">
          {tab === 'ho-so' ? <ProfileTab user={user} /> : <SecurityTab />}
        </div>
        <AccountSidebar user={user} />
      </div>
    </AppShell>
  );
}
