'use client';

import React, { useState } from 'react';
import { FieldGroup } from '@/app/admin/_components/fields';
import {
  btnPrimary,
  btnSecondary,
  FieldError,
  formCls,
  inputCls,
  StickyBar,
} from '@/app/admin/_components/ui';
import { useLeaveGuard } from '@/app/admin/_components/use-leave-guard';
import { useResource } from '@/app/admin/_components/use-resource';
import { Panel } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { apiFetch, errorMessage } from '@/lib/api';
import { editedSince } from '@/lib/edits';
import {
  SETTING_GROUPS,
  settingError,
  shownValue,
  type SettingField,
  type SettingRow,
} from './settings';

const FIELDS = SETTING_GROUPS.flatMap((group) => group.fields);

/**
 * The stored values and what has been typed over them. Held above the tabs, so a look at the
 * activity log does not throw the edits away.
 */
export function useSystemSettings() {
  const list = useResource<SettingRow[]>('/settings');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const rows = new Map(list.data?.map((row) => [row.key, row]));
  const valueOf = (field: SettingField) =>
    edits[field.key] ?? rows.get(field.key)?.value ?? '';
  const changed = FIELDS.filter(
    (f) => valueOf(f) !== (rows.get(f.key)?.value ?? ''),
  );
  const invalid = changed.filter((f) => settingError(f, valueOf(f)));
  useLeaveGuard(
    changed.length > 0 && !busy,
    'Cài đặt bạn vừa đổi chưa được lưu.',
  );

  const edit = (key: string, value: string) => {
    setEdits((e) => ({ ...e, [key]: value }));
    setError('');
    setJustSaved(false);
  };

  const save = async () => {
    if (busy || changed.length === 0 || invalid.length > 0) return;
    setBusy(true);
    setError('');
    try {
      const saved = await apiFetch<SettingRow[]>('/settings', {
        method: 'PUT',
        body: JSON.stringify({
          items: changed.map((f) => ({
            key: f.key,
            value: valueOf(f).trim(),
            description: rows.get(f.key)?.description ?? undefined,
          })),
        }),
      });
      list.setData(saved);
      // What was typed while the request ran is still waiting to be saved
      setEdits((all) => editedSince(all, edits) as Record<string, string>);
      setJustSaved(true);
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được cài đặt. Hãy thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  return {
    ...list,
    rows,
    valueOf,
    edit,
    save,
    discard: () => {
      setEdits({});
      setError('');
    },
    changedCount: changed.length,
    busy,
    saveError: error,
    justSaved,
  };
}

type State = ReturnType<typeof useSystemSettings>;

function SettingControl({
  field,
  state,
}: {
  field: SettingField;
  state: State;
}) {
  const row = state.rows.get(field.key);
  const value = state.valueOf(field);
  const error = settingError(field, value);
  const id = `setting-${field.key}`;
  const described = [`${id}-about`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ');
  const control = {
    id,
    'aria-describedby': described,
    'aria-invalid': Boolean(error),
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      state.edit(field.key, e.target.value),
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-6">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="text-[15px] font-medium text-ink">
          {field.label}
        </label>
        <p id={`${id}-about`} className="text-[14px] text-muted">
          {field.hint}
          {row && value !== row.defaultValue && (
            <span className="block">
              Mặc định: {shownValue(field, row.defaultValue)}
            </span>
          )}
        </p>
      </div>
      <div className="shrink-0 sm:w-40">
        {field.kind === 'switch' ? (
          <select {...control} className={inputCls}>
            <option value="true">Bật</option>
            <option value="false">Tắt</option>
          </select>
        ) : (
          <input
            {...control}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            className={`${inputCls} tabular-nums`}
          />
        )}
        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      </div>
    </div>
  );
}

export function SystemSettings({ state }: { state: State }) {
  if (!state.data) {
    return (
      <Panel flush>
        {state.error ? (
          <LoadError message={state.error} onRetry={state.reload} />
        ) : (
          <ListSkeleton rows={6} />
        )}
      </Panel>
    );
  }

  const status = () => {
    if (state.busy) return 'Đang lưu';
    if (state.changedCount) return `${state.changedCount} thay đổi chưa lưu`;
    return state.justSaved ? 'Đã lưu thay đổi' : 'Chưa có thay đổi';
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        e.currentTarget
          .querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
        state.save();
      }}
      className={`rounded-2xl border border-line bg-white ${formCls}`}
    >
      {SETTING_GROUPS.map((group) => (
        <FieldGroup key={group.title} title={group.title}>
          {group.note && <p className="text-[14px] text-muted">{group.note}</p>}
          {group.fields.map((field) => (
            <SettingControl key={field.key} field={field} state={state} />
          ))}
        </FieldGroup>
      ))}
      <StickyBar error={state.saveError}>
        <p role="status" className="text-[14px] text-muted">
          {status()}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {state.changedCount > 0 && (
            <button
              type="button"
              onClick={state.discard}
              className={btnSecondary}
            >
              Bỏ thay đổi
            </button>
          )}
          <button
            type="submit"
            aria-disabled={state.busy || state.changedCount === 0}
            className={`${btnPrimary} aria-disabled:cursor-default aria-disabled:opacity-50`}
          >
            Lưu thay đổi
          </button>
        </div>
      </StickyBar>
    </form>
  );
}
