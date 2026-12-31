'use client';

import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { NewSessionForm } from '../_components/SessionForm';

export default function AdminNewTrainingSessionPage() {
  return (
    <AppShell requireAdmin>
      <NewSessionForm />
    </AppShell>
  );
}
