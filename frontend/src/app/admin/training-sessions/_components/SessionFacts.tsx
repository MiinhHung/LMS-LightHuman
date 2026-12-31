import React from 'react';
import { Panel } from '@/components/ui/layout';
import { formatDate } from '@/lib/dates';
import { countByStatus, FORMAT_LABELS, type SessionDetail } from './session';

function Fact({
  label,
  wide = false,
  children,
}: {
  label: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={wide ? 'col-span-2 xl:col-span-1' : ''}>
      <dt className="text-[14px] text-muted">{label}</dt>
      <dd className="break-words text-[15px] text-ink">{children}</dd>
    </div>
  );
}

function Place({ value }: { value: string | null }) {
  if (!value) return <>Chưa có</>;
  if (!/^https?:\/\//i.test(value)) return <>{value}</>;
  return (
    <a
      href={value}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-navy underline underline-offset-4"
    >
      {value}
    </a>
  );
}

const longDate = (value: string) =>
  new Date(value).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

/** When, where, who teaches and how people get a seat. */
export function SessionFacts({ session }: { session: SessionDetail }) {
  const seats = countByStatus(session.registrations, 'CONFIRMED');
  return (
    <Panel title="Thông tin lớp">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-1">
        <Fact label="Ngày học">{longDate(session.sessionDate)}</Fact>
        <Fact label="Giờ học">
          <span className="tabular-nums">
            {session.startTime} đến {session.endTime}
          </span>
        </Fact>
        <Fact
          label={session.format === 'ONLINE' ? 'Link phòng học' : 'Địa điểm'}
          wide
        >
          <Place value={session.locationOrLink} />
        </Fact>
        <Fact label="Hình thức">{FORMAT_LABELS[session.format]}</Fact>
        <Fact label="Giảng viên">
          {session.trainer?.fullName ?? 'Chưa phân công'}
        </Fact>
        <Fact label="Số chỗ đã xác nhận">
          <span className="tabular-nums">
            {seats}/{session.capacity}
          </span>
        </Fact>
        <Fact label="Đăng ký">
          {session.requireApproval ? 'Cần duyệt' : 'Tự động xác nhận'}
        </Fact>
        <Fact label="Hạn đăng ký">
          {session.registrationDeadline
            ? formatDate(session.registrationDeadline)
            : 'Không đặt'}
        </Fact>
      </dl>
    </Panel>
  );
}
