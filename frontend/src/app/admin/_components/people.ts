import { apiFetch } from '@/lib/api';

const PAGE_SIZE = 100;

export interface Person {
  id: string;
  fullName: string;
  email: string;
  profile: { department: { id: string; name: string } | null } | null;
}

/** Every active account, page by page: the list endpoint caps a page at 100. */
export async function fetchActivePeople(): Promise<Person[]> {
  const people: Person[] = [];
  let total = Infinity;
  for (let page = 1; people.length < total; page++) {
    const data = await apiFetch<{ items: Person[]; total: number }>(
      `/users?isActive=true&page=${page}&limit=${PAGE_SIZE}`,
    );
    if (data.items.length === 0) break;
    people.push(...data.items);
    total = data.total;
  }
  return people;
}
