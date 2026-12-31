'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, PencilSimple, Plus } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { CourseStatus, ProgramType } from '@/lib/shared';
import { CheckField, SelectField, TextField } from '../_components/fields';
import {
  btnPrimary,
  btnSecondary,
  linkBtn,
  linkBtnDanger,
  Modal,
  Notice,
  tableCls,
  tableWrapCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from '../_components/ui';

type ProgramFilter = 'ALL' | ProgramType;

const PROGRAM_NAME: Record<ProgramType, string> = {
  ONBOARDING: 'Hội nhập',
  KNOWLEDGE: 'Chuyên môn',
};

interface Program {
  id: string;
  title: string;
  type: ProgramType;
}

interface CourseRow {
  id: string;
  title: string;
  status: CourseStatus;
  version: number;
  program: { type: ProgramType } | null;
  modules?: unknown[];
  _count?: { assignments: number };
}

/** A new course starts as a draft; everything else is filled in inside the editor. */
function CreateCourseDialog({
  programs,
  onClose,
}: {
  programs: Program[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [programId, setProgramId] = useState(programs[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [isMandatory, setIsMandatory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!title.trim()) {
      setTitleError('Nhập tên khóa học.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const course = await apiFetch<{ id: string }>('/courses', {
        method: 'POST',
        body: JSON.stringify({
          programId,
          title: title.trim(),
          isMandatory,
          status: 'DRAFT',
        }),
      });
      router.push(`/admin/courses/${course.id}`);
    } catch (e) {
      setError(errorMessage(e, 'Chưa tạo được khóa học. Hãy thử lại.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Tạo khóa học"
      description="Khóa học mới là bản nháp. Bạn thêm nội dung rồi xuất bản sau."
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy || !programId}
            className={btnPrimary}
          >
            Tạo khóa học
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <SelectField
          label="Chương trình"
          value={programId}
          onChange={setProgramId}
          options={programs.map((p) => ({ value: p.id, label: p.title }))}
        />
        <TextField
          label="Tên khóa học"
          value={title}
          onChange={(value) => {
            setTitle(value);
            setTitleError('');
          }}
          error={titleError}
        />
        <CheckField
          label="Khóa học bắt buộc"
          hint="Chỉ nhân viên được giao mới thấy. Bỏ chọn thì mọi nhân viên đều thấy."
          checked={isMandatory}
          onChange={setIsMandatory}
        />
        {error && <Notice tone="danger">{error}</Notice>}
      </div>
    </Modal>
  );
}

function CourseTable({
  courses,
  onArchive,
}: {
  courses: CourseRow[];
  onArchive: (course: CourseRow) => void;
}) {
  return (
    <div className={tableWrapCls}>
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
          {courses.map((c) => (
            <tr key={c.id} className={trCls}>
              <td className={tdCls}>
                <Link
                  href={`/admin/courses/${c.id}`}
                  className="block text-[15px] font-semibold text-ink hover:underline"
                >
                  {c.title}
                </Link>
                <span className="mt-0.5 flex flex-wrap gap-x-4 text-[14px] text-muted">
                  {c.program && <span>{PROGRAM_NAME[c.program.type]}</span>}
                  <span>Phiên bản {c.version}</span>
                </span>
              </td>
              <td data-label="Trạng thái" className={tdCls}>
                <span>
                  <StatusBadge status={c.status} />
                </span>
              </td>
              <td
                data-label="Module"
                className={`${tdCls} text-right tabular-nums`}
              >
                {c.modules?.length ?? 0}
              </td>
              <td
                data-label="Học viên"
                className={`${tdCls} text-right tabular-nums`}
              >
                {c._count?.assignments ?? 0}
              </td>
              <td
                data-actions=""
                className={`${tdCls} whitespace-nowrap text-right`}
              >
                <Link href={`/admin/courses/${c.id}`} className={linkBtn}>
                  <PencilSimple size={16} aria-hidden="true" />
                  Biên tập
                </Link>
                {c.status !== 'ARCHIVED' && (
                  <button
                    type="button"
                    onClick={() => onArchive(c)}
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
  );
}

function useCourseList() {
  const [data, setData] = useState<{
    programs: Program[];
    courses: CourseRow[];
  } | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [programs, courses] = await Promise.all([
        apiFetch<Program[]>('/programs?includeDraft=true'),
        apiFetch<CourseRow[]>('/courses'),
      ]);
      setData({ programs, courses });
    } catch (e) {
      setError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return { data, error, load };
}

function CourseList() {
  const { data, error, load } = useCourseList();
  const { confirm } = useConfirmDialog();
  const [isCreating, setIsCreating] = useState(false);
  const [view, setView] = useState<ProgramFilter>('ALL');
  const [notice, setNotice] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);

  const courses = data?.courses ?? [];
  const inView = (filter: ProgramFilter) =>
    filter === 'ALL'
      ? courses
      : courses.filter((c) => c.program?.type === filter);

  const archive = async (course: CourseRow) => {
    const ok = await confirm({
      title: 'Lưu trữ khóa học?',
      message:
        'Khóa học sẽ ẩn khỏi danh sách của học viên. Dữ liệu học tập đã có vẫn được giữ.',
      confirmLabel: 'Lưu trữ khóa học',
      tone: 'danger',
    });
    if (!ok) return;
    setNotice(null);
    try {
      await apiFetch(`/courses/${course.id}`, { method: 'DELETE' });
      setNotice({ tone: 'success', text: `Đã lưu trữ "${course.title}"` });
      await load();
    } catch (e) {
      setNotice({
        tone: 'danger',
        text: errorMessage(e, 'Chưa lưu trữ được khóa học. Hãy thử lại.'),
      });
    }
  };

  const createButton = (
    <button
      type="button"
      onClick={() => setIsCreating(true)}
      className={btnPrimary}
    >
      <Plus size={16} aria-hidden="true" />
      Tạo khóa học
    </button>
  );

  const content = () => {
    if (error) return <LoadError message={error} onRetry={load} />;
    if (!data) return <TableSkeleton />;
    const visible = inView(view);
    if (visible.length === 0) {
      return (
        <EmptyState
          icon={<BookOpen size={20} />}
          title="Chưa có khóa học"
          description="Tạo khóa học đầu tiên rồi thêm module và bài học."
          action={createButton}
        />
      );
    }
    return <CourseTable courses={visible} onArchive={archive} />;
  };

  return (
    <>
      <PageHeader
        title="Khóa học"
        description="Soạn nội dung và giao khóa học cho nhân viên."
        actions={data && inView(view).length > 0 ? createButton : undefined}
      >
        <Tabs
          label="Lọc theo chương trình"
          value={view}
          onChange={setView}
          items={(['ALL', 'ONBOARDING', 'KNOWLEDGE'] as const).map((value) => ({
            value,
            label: value === 'ALL' ? 'Tất cả' : PROGRAM_NAME[value],
            count: data ? inView(value).length : undefined,
          }))}
        />
      </PageHeader>

      <div aria-live="polite">
        {notice && (
          <div className="mb-4">
            <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>
              {notice.text}
            </Notice>
          </div>
        )}
      </div>

      <Panel flush>{content()}</Panel>

      {isCreating && data && (
        <CreateCourseDialog
          programs={data.programs}
          onClose={() => setIsCreating(false)}
        />
      )}
    </>
  );
}

export default function AdminCoursesPage() {
  return (
    <AppShell requireAdmin>
      <CourseList />
    </AppShell>
  );
}
