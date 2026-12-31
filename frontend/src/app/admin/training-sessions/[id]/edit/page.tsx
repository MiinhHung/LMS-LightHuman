'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { EditSessionForm } from '../../_components/SessionForm';

export default function AdminEditTrainingSessionPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AppShell requireAdmin>
      <EditSessionForm key={id} id={id} />
    </AppShell>
  );
}
