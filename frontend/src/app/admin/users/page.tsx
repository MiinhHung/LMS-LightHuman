'use client';

import React, { Suspense } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { UserDirectory } from './_components/UserDirectory';

export default function AdminUsersPage() {
  return (
    <AppShell requireAdmin>
      <Suspense>
        <UserDirectory />
      </Suspense>
    </AppShell>
  );
}
