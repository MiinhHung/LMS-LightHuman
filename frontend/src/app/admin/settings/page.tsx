'use client';

import React, { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader, Tabs } from '@/components/ui/layout';
import { AuditLog } from './_components/AuditLog';
import {
  SystemSettings,
  useSystemSettings,
} from './_components/SystemSettings';

type View = 'settings' | 'audit';

function SettingsScreen() {
  const pathname = usePathname();
  const view: View =
    useSearchParams().get('tab') === 'audit' ? 'audit' : 'settings';
  const settings = useSystemSettings();

  const show = (next: View) =>
    window.history.replaceState(
      null,
      '',
      next === 'audit' ? '?tab=audit' : pathname,
    );

  return (
    <>
      <PageHeader
        title="Cài đặt"
        description="Các mức áp dụng cho toàn hệ thống và nhật ký thao tác."
      >
        <Tabs
          label="Chế độ xem"
          value={view}
          onChange={show}
          items={[
            { value: 'settings', label: 'Cài đặt' },
            { value: 'audit', label: 'Nhật ký' },
          ]}
        />
      </PageHeader>
      {view === 'settings' ? (
        <div className="max-w-3xl">
          <SystemSettings state={settings} />
        </div>
      ) : (
        <AuditLog />
      )}
    </>
  );
}

export default function AdminSettingsPage() {
  return (
    <AppShell requireAdmin>
      <Suspense>
        <SettingsScreen />
      </Suspense>
    </AppShell>
  );
}
