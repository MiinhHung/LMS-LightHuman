'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, PencilSimple, Plus } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import {
  btnPrimary,
  btnSecondary,
  Field,
  inputCls,
  linkBtn,
  linkBtnDanger,
  Modal,
  tableCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from '../_components/ui';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

type ProgramFilter = 'ALL' | 'ONBOARDING' | 'KNOWLEDGE';

export default function AdminCoursesPage() {
  const [programs, setPrograms] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [view, setView] = useState<ProgramFilter>('ALL');
  const [form, setForm] = useState({
    programId: '',
    title: '',
    description: '',
    category: 'Tuyển dụng & Headhunt',
    estimatedMinutes: 60,
    isMandatory: true,
    status: 'PUBLISHED',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [progs, crs] = await Promise.all([
        apiFetch<any[]>('/programs?includeDraft=true'),
        apiFetch<any[]>('/courses'),
      ]);
      setPrograms(progs);
      setCourses(crs);
      if (progs[0] && !form.programId) {
        setForm((prev) => ({ ...prev, programId: progs[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/courses', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setShowCreate(false);
    load();
  };

  const { confirm: askConfirm } = useConfirmDialog();
  const handleArchive = async (id: string) => {
    const ok = await askConfirm({
      title: 'Lưu trữ khóa học?',
      message:
        'Khóa học sẽ ẩn khỏi danh sách của học viên. Dữ liệu học tập đã có vẫn được giữ.',
      confirmLabel: 'Lưu trữ',
      tone: 'danger',
    });
    if (!ok) return;
    await apiFetch(`/courses/${id}`, { method: 'DELETE' });
    load();
  };

  const countOf = (t: ProgramFilter) =>
    t === 'ALL'
      ? courses.length
      : courses.filter((c) => c.program?.type === t).length;
  const visible =
    view === 'ALL' ? courses : courses.filter((c) => c.program?.type === view);

  return (
    <AppShell requireAdmin>
      <PageHeader
        title="Khóa học & nội dung"
        description="Biên tập module, bài học, bài kiểm tra và giao khóa cho nhân viên."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className={btnPrimary}
          >
            <Plus size={15} />
            Tạo khóa học
          </button>
        }
      >
        <Tabs
          label="Lọc theo phân hệ"
          value={view}
          onChange={setView}
          items={[
            { value: 'ALL', label: 'Tất cả', count: countOf('ALL') },
            {
              value: 'ONBOARDING',
              label: 'Hội nhập',
              count: countOf('ONBOARDING'),
            },
            {
              value: 'KNOWLEDGE',
              label: 'Chuyên môn',
              count: countOf('KNOWLEDGE'),
            },
          ]}
        />
      </PageHeader>

      <Panel flush>
        {loading ? (
          <TableSkeleton />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={20} />}
            title="Chưa có khóa học"
            description="Tạo khóa học đầu tiên rồi thêm module và bài học."
            action={
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className={btnPrimary}
              >
                <Plus size={15} />
                Tạo khóa học
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead className={theadCls}>
                <tr>
                  <th className={thCls}>Khóa học</th>
                  <th className={thCls}>Trạng thái</th>
                  <th className={`${thCls} text-right`}>Module</th>
                  <th className={`${thCls} text-right`}>Học viên</th>
                  <th className={`${thCls} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.map((c) => (
                  <tr key={c.id} className={trCls}>
                    <td className={tdCls}>
                      <span className="block font-mono text-[11px] text-gold-deep">
                        {c.program?.type === 'ONBOARDING'
                          ? 'Hội nhập'
                          : 'Chuyên môn'}{' '}
                        · v{c.version}
                      </span>
                      <Link
                        href={`/admin/courses/${c.id}`}
                        className="mt-0.5 block font-semibold text-ink hover:underline"
                      >
                        {c.title}
                      </Link>
                    </td>
                    <td className={tdCls}>
                      <StatusBadge status={c.status} />
                    </td>
                    <td className={`${tdCls} type-figure text-right`}>
                      {c.modules?.length || 0}
                    </td>
                    <td className={`${tdCls} type-figure text-right`}>
                      {c._count?.assignments || 0}
                    </td>
                    <td className={`${tdCls} whitespace-nowrap text-right`}>
                      <Link
                        href={`/admin/courses/${c.id}`}
                        className={linkBtn}
                        title="Quản lý module, video/PDF, quiz & giao khóa"
                      >
                        <PencilSimple size={13} />
                        Biên tập
                      </Link>
                      {c.status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          onClick={() => handleArchive(c.id)}
                          className={linkBtnDanger}
                        >
                          Lưu trữ
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {showCreate && (
        <Modal
          title="Tạo khóa học"
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className={btnSecondary}
              >
                Hủy
              </button>
              <button type="submit" className={btnPrimary}>
                Tạo khóa học
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <Field label="Chương trình">
              <select
                required
                value={form.programId}
                onChange={(e) =>
                  setForm({ ...form, programId: e.target.value })
                }
                className={inputCls}
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.type})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tên khóa học *">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Mô tả">
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Mô tả nội dung khóa học"
                className={inputCls}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Danh mục">
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Thời lượng (phút)">
                <input
                  type="number"
                  value={form.estimatedMinutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estimatedMinutes: Number(e.target.value),
                    })
                  }
                  className={`${inputCls} type-figure`}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 items-end gap-3">
              <label className="flex items-center gap-2 pb-2 text-[13px] text-body">
                <input
                  type="checkbox"
                  checked={form.isMandatory}
                  onChange={(e) =>
                    setForm({ ...form, isMandatory: e.target.checked })
                  }
                  className="accent-navy"
                />
                Khóa học bắt buộc
              </label>
              <Field label="Trạng thái">
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className={inputCls}
                >
                  <option value="DRAFT">Bản nháp</option>
                  <option value="PUBLISHED">Xuất bản ngay</option>
                </select>
              </Field>
            </div>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
