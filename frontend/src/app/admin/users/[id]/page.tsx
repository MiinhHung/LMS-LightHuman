'use client';

import React, { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { EditUserForm } from '../_components/UserForm';

export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AppShell requireAdmin>
      <Suspense>
        <EditUserForm key={id} id={id} />
      </Suspense>
    </AppShell>
  );
}
