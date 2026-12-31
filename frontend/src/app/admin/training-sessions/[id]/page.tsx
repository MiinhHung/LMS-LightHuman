'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { SessionView } from '../_components/SessionView';

export default function AdminTrainingSessionPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AppShell requireMentor>
      <SessionView key={id} id={id} />
    </AppShell>
  );
}
