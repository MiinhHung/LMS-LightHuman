import React from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SESSION_STATUS_LABELS } from '@/lib/shared';
import { shownStatus, type SessionDetail } from './session';

/** The class as it stands today, in the words of this feature. */
export function SessionBadge({
  session,
}: {
  session: Pick<SessionDetail, 'status' | 'sessionDate'>;
}) {
  const status = shownStatus(session);
  return (
    <StatusBadge
      status={status}
      labelOverride={SESSION_STATUS_LABELS[status]}
      toneOverride={status === 'COMPLETED' ? 'neutral' : undefined}
    />
  );
}
