'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckField,
  ChoiceField,
  FieldGroup,
  FormField,
  SelectField,
  TextArea,
  TextField,
  withSaved,
} from '@/app/admin/_components/fields';
import { fetchActivePeople, type Person } from '@/app/admin/_components/people';
import {
  btnPrimary,
  btnSecondary,
  formCls,
  inputCls,
  StickyBar,
} from '@/app/admin/_components/ui';
import { useLeaveGuard } from '@/app/admin/_components/use-leave-guard';
import { PageHeader, Panel } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { apiFetch, errorMessage } from '@/lib/api';
import {
  changedPayload,
  checkForm,
  countByStatus,
  EMPTY_FORM,
  FORMAT_LABELS,
  toForm,
  toPayload,
  type SessionDetail,
  type SessionForm as Values,
  type SessionFormat,
} from './session';
import { useSession } from './use-session';

const LIST = '/admin/training-sessions';
const LEAVE_MESSAGE = 'Thông tin lớp bạn vừa nhập sẽ mất nếu bạn rời trang.';
const FORMAT_OPTIONS = (['OFFLINE', 'ONLINE'] as SessionFormat[]).map(
  (value) => ({ value, label: FORMAT_LABELS[value] }),
);

/** Teacher choices; a failed load still lets the rest of the form be saved. */
function useTrainers() {
  const [people, setPeople] = useState<Person[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetchActivePeople()
      .then(setPeople)
      .catch(() => setFailed(true));
  }, []);
  return { people, failed };
}

function TimeField({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField label={label} error={error}>
      {(control) => (
        <input
          {...control}
          type="time"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} tabular-nums`}
        />
      )}
    </FormField>
  );
}

interface FieldsProps {
  form: Values;
  errors: Record<string, string>;
  set: (edits: Partial<Values>) => void;
}

function AboutFields({
  form,
  errors,
  set,
  trainer,
}: FieldsProps & { trainer: SessionDetail['trainer'] }) {
  const trainers = useTrainers();
  const options = withSaved(
    [
      { value: '', label: 'Chưa phân công' },
      ...trainers.people.map((p) => ({ value: p.id, label: p.fullName })),
    ],
    trainer ? { value: trainer.id, label: trainer.fullName } : null,
  );
  return (
    <FieldGroup title="Thông tin lớp">
      <TextField
        label="Tên lớp"
        value={form.title}
        onChange={(title) => set({ title })}
        error={errors.title}
      />
      <TextField
        label="Chủ đề"
        value={form.topic}
        onChange={(topic) => set({ topic })}
        error={errors.topic}
      />
      <SelectField
        label="Giảng viên"
        hint={
          trainers.failed
            ? 'Chưa tải được danh sách nhân viên. Tải lại trang để chọn.'
            : undefined
        }
        value={form.trainerId}
        onChange={(trainerId) => set({ trainerId })}
        options={options}
      />
      <TextArea
        label="Mô tả"
        optional
        value={form.description}
        onChange={(description) => set({ description })}
      />
      <TextArea
        label="Mục tiêu"
        optional
        value={form.objectives}
        onChange={(objectives) => set({ objectives })}
      />
    </FieldGroup>
  );
}

function ScheduleFields({
  form,
  errors,
  set,
  notifies,
}: FieldsProps & { notifies: boolean }) {
  return (
    <FieldGroup title="Thời gian và địa điểm">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <TextField
            label="Ngày học"
            type="date"
            value={form.sessionDate}
            onChange={(sessionDate) => set({ sessionDate })}
            error={errors.sessionDate}
          />
        </div>
        <TimeField
          label="Bắt đầu"
          value={form.startTime}
          onChange={(startTime) => set({ startTime })}
          error={errors.startTime}
        />
        <TimeField
          label="Kết thúc"
          value={form.endTime}
          onChange={(endTime) => set({ endTime })}
          error={errors.endTime}
        />
      </div>
      {notifies && (
        <p className="text-[14px] text-muted">
          Đổi ngày hoặc giờ bắt đầu sẽ gửi thông báo cho người đã đăng ký.
        </p>
      )}
      <ChoiceField
        legend="Hình thức"
        value={form.format}
        onChange={(format) => set({ format })}
        options={FORMAT_OPTIONS}
      />
      <TextField
        label={form.format === 'ONLINE' ? 'Link phòng học' : 'Địa điểm'}
        optional
        placeholder={
          form.format === 'ONLINE'
            ? 'https://meet.google.com/...'
            : 'Phòng họp, tầng 5'
        }
        value={form.locationOrLink}
        onChange={(locationOrLink) => set({ locationOrLink })}
      />
    </FieldGroup>
  );
}

function SeatFields({ form, errors, set }: FieldsProps) {
  return (
    <FieldGroup title="Đăng ký">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label="Số chỗ"
          inputMode="numeric"
          value={form.capacity}
          onChange={(capacity) => set({ capacity })}
          error={errors.capacity}
        />
        <TextField
          label="Hạn đăng ký"
          type="date"
          optional
          value={form.registrationDeadline}
          onChange={(registrationDeadline) => set({ registrationDeadline })}
          error={errors.registrationDeadline}
        />
      </div>
      <CheckField
        label="Duyệt từng đăng ký"
        hint="Người đăng ký chỉ được nhận sau khi Admin hoặc HR duyệt."
        checked={form.requireApproval}
        onChange={(requireApproval) => set({ requireApproval })}
      />
    </FieldGroup>
  );
}

/** Creating a class, or editing the one given. */
function Editor({ session }: { session?: SessionDetail }) {
  const router = useRouter();
  const saved = session ? toForm(session) : EMPTY_FORM;
  const [form, setForm] = useState(saved);
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useLeaveGuard(dirty && !busy, LEAVE_MESSAGE);
  const errors: Record<string, string> =
    attempts > 0 ? checkForm(form, saved) : {};
  const set = useCallback(
    (edits: Partial<Values>) => setForm((f) => ({ ...f, ...edits })),
    [],
  );

  useEffect(() => {
    if (attempts === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [attempts]);

  const save = async (status: 'OPEN' | 'DRAFT') => {
    if (busy || (session && !dirty)) return;
    if (Object.values(checkForm(form, saved)).some(Boolean)) {
      setAttempts((n) => n + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = session
        ? await apiFetch<{ id: string }>(`/training-sessions/${session.id}`, {
            method: 'PATCH',
            body: JSON.stringify(changedPayload(form, saved)),
          })
        : await apiFetch<{ id: string }>('/training-sessions', {
            method: 'POST',
            body: JSON.stringify({ ...toPayload(form), status }),
          });
      router.replace(`${LIST}/${result.id}`);
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được lớp. Hãy thử lại.'));
      setBusy(false);
    }
  };

  const isLive = session?.status === 'OPEN' || session?.status === 'FULL';
  const registered = session
    ? countByStatus(session.registrations, 'CONFIRMED') +
      countByStatus(session.registrations, 'PENDING')
    : 0;
  const back = session
    ? { href: `${LIST}/${session.id}`, label: 'Về trang lớp' }
    : { href: LIST, label: 'Lớp Training' };

  return (
    <>
      <PageHeader
        back={back}
        title={session ? 'Sửa lớp' : 'Tạo lớp'}
        description={session?.title}
      />
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save('OPEN');
        }}
        className={`max-w-3xl rounded-2xl border border-line bg-white ${formCls}`}
      >
        <AboutFields
          form={form}
          errors={errors}
          set={set}
          trainer={session?.trainer ?? null}
        />
        <ScheduleFields
          form={form}
          errors={errors}
          set={set}
          notifies={isLive && registered > 0}
        />
        <SeatFields form={form} errors={errors} set={set} />
        <StickyBar error={error}>
          <p role="status" className="text-[14px] text-muted">
            {busy
              ? 'Đang lưu'
              : session
                ? dirty
                  ? 'Có thay đổi chưa lưu'
                  : 'Chưa có thay đổi'
                : 'Mở đăng ký sẽ gửi thông báo cho mọi nhân viên.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={back.href} className={btnSecondary}>
              Hủy
            </Link>
            {!session && (
              <button
                type="button"
                disabled={busy}
                onClick={() => save('DRAFT')}
                className={btnSecondary}
              >
                Lưu bản nháp
              </button>
            )}
            <button
              type="submit"
              aria-disabled={busy || (Boolean(session) && !dirty)}
              className={`${btnPrimary} aria-disabled:cursor-default aria-disabled:opacity-50`}
            >
              {session ? 'Lưu thay đổi' : 'Tạo và mở đăng ký'}
            </button>
          </div>
        </StickyBar>
      </form>
    </>
  );
}

export function NewSessionForm() {
  return <Editor />;
}

export function EditSessionForm({ id }: { id: string }) {
  const { session, error, load } = useSession(id);
  if (session) return <Editor session={session} />;
  return (
    <>
      <PageHeader
        back={{ href: LIST, label: 'Lớp Training' }}
        title="Sửa lớp"
      />
      <Panel flush>
        {error ? (
          <LoadError message={error} onRetry={load} />
        ) : (
          <ListSkeleton />
        )}
      </Panel>
    </>
  );
}
