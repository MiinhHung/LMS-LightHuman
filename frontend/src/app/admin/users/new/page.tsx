'use client';

import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { NewUserForm } from '../_components/UserForm';

export default function AdminNewUserPage() {
  return (
    <AppShell requireAdmin>
      <NewUserForm />
    </AppShell>
  );
}
