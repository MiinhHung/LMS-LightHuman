'use client';

import { useEffect, useState } from 'react';
import { useResource } from '@/app/admin/_components/use-resource';
import type { StaffMember } from './staff';

export const PAGE_SIZE = 20;
const TYPING_PAUSE_MS = 300;

const NO_FILTERS = { q: '', departmentId: '', roleCode: '', isActive: '' };
export type StaffFilters = typeof NO_FILTERS;

function useSettled(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/** Filters, page and the matching page of accounts. The API filters and pages. */
export function useStaffList() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const q = useSettled(filters.q.trim());

  const query = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
  });
  const applied = { ...filters, q };
  for (const [key, value] of Object.entries(applied)) {
    if (value) query.set(key, value);
  }
  const list = useResource<{ items: StaffMember[]; total: number }>(
    `/users?${query}`,
  );

  const filter = (edits: Partial<StaffFilters>) => {
    setFilters((f) => ({ ...f, ...edits }));
    setPage(1);
  };

  return {
    ...list,
    filters,
    filter,
    clearFilters: () => filter(NO_FILTERS),
    filtered: Object.values(applied).some(Boolean),
    page,
    setPage,
  };
}
