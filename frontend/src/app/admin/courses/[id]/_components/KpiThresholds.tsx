'use client';

import React, { useState } from 'react';
import { TextField } from '@/app/admin/_components/fields';
import {
  btnPrimarySm,
  btnSecondarySm,
  linkBtn,
} from '@/app/admin/_components/ui';
import { Panel } from '@/components/ui/layout';
import { apiFetch, errorMessage } from '@/lib/api';
import { emptyToNull, type KpiData } from './course-editor';
import type { EditorCtx } from './use-course-editor';

function KpiForm({
  ctx,
  kpi,
  onClose,
}: {
  ctx: EditorCtx;
  kpi: KpiData;
  onClose: () => void;
}) {
  const [value, setValue] = useState(kpi.targetValue ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/assignments/kpi/templates/${kpi.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ targetValue: emptyToNull(value) }),
      });
      await ctx.reload();
      ctx.notify('Đã lưu ngưỡng');
      onClose();
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được ngưỡng. Hãy thử lại.'));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <TextField
        label={`Ngưỡng cho "${kpi.metricName}"`}
        hint={`${kpi.unit ? `Đơn vị: ${kpi.unit}. ` : ''}Bỏ trống để xóa ngưỡng.`}
        value={value}
        onChange={setValue}
        error={error}
      />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnPrimarySm}>
          Lưu ngưỡng
        </button>
        <button type="button" onClick={onClose} className={btnSecondarySm}>
          Hủy
        </button>
      </div>
    </form>
  );
}

function byStage(kpis: KpiData[]): [string, KpiData[]][] {
  const stages = new Map<string, KpiData[]>();
  kpis.forEach((kpi) =>
    stages.set(kpi.stageName, [...(stages.get(kpi.stageName) ?? []), kpi]),
  );
  return [...stages];
}

/** Target values of the course's KPI forms, stage by stage. */
export function KpiThresholds({ ctx }: { ctx: EditorCtx }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  return (
    <div className="space-y-5">
      {byStage(ctx.course.kpiTemplates).map(([stage, kpis]) => (
        <Panel key={stage} title={stage} flush>
          <ul className="divide-y divide-line">
            {kpis.map((kpi) => (
              <li key={kpi.id} className="px-5 py-3">
                {editingId === kpi.id ? (
                  <KpiForm
                    ctx={ctx}
                    kpi={kpi}
                    onClose={() => setEditingId(null)}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <p className="min-w-0 flex-1 basis-56 text-[15px] text-ink">
                      {kpi.metricName}
                    </p>
                    <p
                      className={`text-[15px] tabular-nums ${kpi.targetValue ? 'font-medium text-ink' : 'text-muted'}`}
                    >
                      {kpi.targetValue || 'Chưa đặt ngưỡng'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingId(kpi.id)}
                      aria-label={`Sửa ngưỡng của ${kpi.metricName}`}
                      className={linkBtn}
                    >
                      Sửa
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
