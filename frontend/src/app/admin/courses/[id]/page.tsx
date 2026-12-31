'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { CourseEditor } from './_components/CourseEditor';

export default function AdminCourseEditorPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AppShell requireAdmin>
      <CourseEditor key={id} id={id} />
    </AppShell>
  );
}
