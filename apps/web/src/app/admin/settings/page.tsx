'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CaretLeft,
  CaretRight,
  CheckCircle,
  ClockCounterClockwise,
  FloppyDisk,
} from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { apiFetch } from '@/lib/api';
import {
  btnPrimary,
  btnSecondarySm,
  inputCls,
  tableCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from '../_components/ui';

interface SettingRow {
  key: string;
  value: string;
  defaultValue: string;
  description: string | null;
  updatedAt: string | null;
  isDefault: boolean;
}

interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: any;
  createdAt: string;
  actor: { id: string; fullName: string; email: string } | null;
}

// Keys must match DEFAULT_SYSTEM_SETTINGS in @lms/shared, which the API reads.
const SETTING_LABELS: Record<string, string> = {
  VIDEO_COMPLETION_PERCENT: 'Ngưỡng % xem video để tính hoàn thành bài học',
  PDF_REQUIRE_CONFIRM:
    'Bài PDF cần học viên bấm xác nhận đã đọc mới tính hoàn thành',
  QUIZ_DEFAULT_PASSING_SCORE: 'Điểm đạt mặc định của bài kiểm tra (%)',
  QUIZ_DEFAULT_MAX_ATTEMPTS: 'Số lần làm bài kiểm tra tối đa mặc định',
  SESSION_CANCEL_HOURS_BEFORE:
    'Số giờ tối thiểu trước buổi học được phép hủy đăng ký',
  SESSION_WAITLIST_ENABLED: 'Cho phép danh sách chờ khi lớp đã đủ chỗ',
};

const isBooleanSetting = (s: SettingRow) =>
  s.defaultValue === 'true' || s.defaultValue === 'false';

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<'settings' | 'audit'>('settings');
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<SettingRow[]>('/settings');
      setSettings(data);
      const map: Record<string, string> = {};
      data.forEach((s) => {
        map[s.key] = s.value;
      });
      setValues(map);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    const res = await apiFetch<{ items: AuditLogRow[]; total: number }>(
      `/audit-logs?page=${page}&limit=20`,
    );
    setLogs(res.items || []);
    setTotalLogs(res.total || 0);
  }, [page]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (tab === 'audit') loadLogs();
  }, [tab, loadLogs]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const items = settings.map((s) => ({
        key: s.key,
        value: values[s.key] ?? s.value,
        description: s.description || undefined,
      }));
      await apiFetch('/settings', {
        method: 'PUT',
        body: JSON.stringify({ items }),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
      loadSettings();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell requireAdmin>
      <PageHeader
        title="Cài đặt hệ thống"
        description="Tham số vận hành của LMS và nhật ký thao tác của quản trị viên."
      >
        <Tabs
          label="Chế độ xem"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'settings', label: 'Cài đặt' },
            { value: 'audit', label: 'Nhật ký' },
          ]}
        />
      </PageHeader>

      {tab === 'settings' ? (
        <form onSubmit={saveSettings}>
          <Panel
            title="Tham số vận hành"
            description="Áp dụng cho toàn bộ khóa học, bài kiểm tra và lớp training."
            flush
          >
            {loading ? (
              <TableSkeleton rows={6} />
            ) : (
              <ul className="divide-y divide-line">
                {settings.map((s) => {
                  const label = SETTING_LABELS[s.key] || s.key;
                  const inputId = `setting-${s.key}`;
                  return (
                    <li
                      key={s.key}
                      className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={inputId}
                          className="text-[13px] font-medium text-ink"
                        >
                          {label}
                        </label>
                        <p className="mt-0.5 text-[12px] text-muted">
                          {s.isDefault ? (
                            'Đang dùng giá trị mặc định'
                          ) : (
                            <>
                              Mặc định:{' '}
                              <span className="font-mono">
                                {isBooleanSetting(s)
                                  ? s.defaultValue === 'true'
                                    ? 'Bật'
                                    : 'Tắt'
                                  : s.defaultValue}
                              </span>
                            </>
                          )}
                          {s.description ? `. ${s.description}` : ''}
                        </p>
                      </div>
                      {isBooleanSetting(s) ? (
                        <select
                          id={inputId}
                          value={values[s.key] ?? s.value}
                          onChange={(e) =>
                            setValues((prev) => ({
                              ...prev,
                              [s.key]: e.target.value,
                            }))
                          }
                          className={`${inputCls} sm:w-36`}
                        >
                          <option value="true">Bật</option>
                          <option value="false">Tắt</option>
                        </select>
                      ) : (
                        <input
                          id={inputId}
                          type="number"
                          min={0}
                          value={values[s.key] ?? s.value}
                          onChange={(e) =>
                            setValues((prev) => ({
                              ...prev,
                              [s.key]: e.target.value,
                            }))
                          }
                          className={`${inputCls} type-figure sm:w-36`}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-line bg-wash px-5 py-3">
              <div role="status" aria-live="polite">
                {savedNotice && (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success">
                    <CheckCircle size={15} />
                    Đã lưu cấu hình hệ thống
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={saving || loading}
                className={btnPrimary}
              >
                <FloppyDisk size={15} />
                {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
              </button>
            </div>
          </Panel>
        </form>
      ) : (
        <Panel
          title="Nhật ký hệ thống"
          description="Các thao tác thay đổi dữ liệu, mới nhất trước."
          flush
          action={
            <span className="text-[12px] text-muted">
              <span className="type-figure font-semibold text-ink">
                {totalLogs}
              </span>{' '}
              bản ghi
            </span>
          }
        >
          {logs.length === 0 ? (
            <EmptyState
              icon={<ClockCounterClockwise size={20} />}
              title="Chưa có nhật ký hoạt động"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className={thCls}>Thời gian</th>
                    <th className={thCls}>Người thực hiện</th>
                    <th className={thCls}>Hành động</th>
                    <th className={thCls}>Đối tượng</th>
                    <th className={thCls}>Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {logs.map((log) => (
                    <tr key={log.id} className={trCls}>
                      <td
                        className={`${tdCls} type-figure whitespace-nowrap text-[12px] text-muted`}
                      >
                        {new Date(log.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td className={`${tdCls} font-medium text-ink`}>
                        {log.actor?.fullName || 'Hệ thống'}
                      </td>
                      <td className={tdCls}>
                        <span className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] text-navy">
                          {log.action}
                        </span>
                      </td>
                      <td className={`${tdCls} text-[12px] text-body`}>
                        {log.entityType}
                        {log.entityId && (
                          <span className="font-mono text-muted">
                            {' '}
                            #{log.entityId.slice(0, 8)}
                          </span>
                        )}
                      </td>
                      <td
                        className={`${tdCls} max-w-xs truncate font-mono text-[11px] text-muted`}
                        title={
                          log.metadata
                            ? JSON.stringify(log.metadata)
                            : undefined
                        }
                      >
                        {log.metadata ? JSON.stringify(log.metadata) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalLogs > 20 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[12px] text-muted">
              <span>
                Trang{' '}
                <span className="type-figure text-ink">
                  {page}/{Math.ceil(totalLogs / 20)}
                </span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className={btnSecondarySm}
                >
                  <CaretLeft size={12} />
                  Trước
                </button>
                <button
                  type="button"
                  disabled={page * 20 >= totalLogs}
                  onClick={() => setPage((p) => p + 1)}
                  className={btnSecondarySm}
                >
                  Sau
                  <CaretRight size={12} />
                </button>
              </div>
            </div>
          )}
        </Panel>
      )}
    </AppShell>
  );
}
