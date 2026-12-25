import React from 'react';
import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import type { SubmissionStatus } from '../lib/types';

export const StatusBadge: React.FC<{ status: SubmissionStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  if (status === 'APPROVED') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 font-semibold text-emerald-800 ${
          compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        Approved
      </span>
    );
  }
  if (status === 'PENDING_APPROVAL') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 font-semibold text-amber-800 ${
          compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <Clock3 className="h-3.5 w-3.5 text-amber-600" />
        Pending Review
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 font-semibold text-rose-800 ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <XCircle className="h-3.5 w-3.5 text-rose-600" />
      Rejected
    </span>
  );
};
