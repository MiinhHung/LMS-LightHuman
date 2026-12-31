'use client';

import React, { Suspense } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SessionList } from './_components/SessionList';

export default function AdminTrainingSessionsPage() {
  return (
    <AppShell requireMentor>
      {/* useSearchParams needs a boundary for the production build */}
      <Suspense>
        <SessionList />
      </Suspense>
    </AppShell>
  );
}
