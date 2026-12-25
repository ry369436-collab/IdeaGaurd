import React, { useState } from 'react';
import { X, CheckCircle2, XCircle, AlertTriangle, MessageSquareText, Layers } from 'lucide-react';
import type { Submission } from '../lib/types';
import { SimilarityGauge } from './SimilarityGauge';
import { StatusBadge } from './StatusBadge';

interface ComparisonModalProps {
  submission: Submission;
  thresholdPercentage: number;
  canReview: boolean;
  onClose: () => void;
  onDecision: (submissionId: string, decision: 'APPROVED' | 'REJECTED', feedback: string) => Promise<void>;
}

export const ComparisonModal: React.FC<ComparisonModalProps> = ({
  submission,
  thresholdPercentage,
  canReview,
  onClose,
  onDecision,
}) => {
  const [feedback, setFeedback] = useState(submission.professorFeedback || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matched = submission.matchedSubmission;
  const pct = Math.round((submission.maxSimilarityScore || 0) * 100);
  const overlapTerms = submission.matchedOverlapTerms || [];

  const handleAction = async (decision: 'APPROVED' | 'REJECTED') => {
    setError(null);
    setSubmitting(true);
    try {
      await onDecision(submission.id, decision, feedback.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save review decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink-950/50 p-4 backdrop-blur-sm">
      <div className="relative my-8 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-elevated">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-200 bg-ink-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <StatusBadge status={submission.status} />
            <div>
              <h2 className="text-base font-bold text-ink-900">Side-by-Side Originality Review</h2>
              <p className="text-xs text-ink-500">
                Submitted by <strong>{submission.teamName}</strong> ({submission.studentName})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-200/70 hover:text-ink-800"
            aria-label="Close review modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Top Summary Strip */}
          <div className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-ink-200 bg-ink-50/50 p-4 md:grid-cols-3 md:items-center">
            <div className="flex justify-center">
              <SimilarityGauge
                percentage={pct}
                thresholdPercentage={thresholdPercentage}
                size="sm"
                label={`Max similarity vs. ${thresholdPercentage}% rule`}
              />
            </div>
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 text-sm font-bold text-ink-900">
                {pct >= thresholdPercentage ? (
                  <>
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Semantic Conflict Detected ({pct}% overlap)
                  </>
                ) : (
                  <>
                    <Layers className="h-4 w-4 text-brand-700" />
                    Highest Similarity Match ({pct}% overlap)
                  </>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                {matched
                  ? `Closest existing submission in this form is "${matched.projectTitle}" by ${matched.teamName}.`
                  : 'No conflicting submission was found in this form.'}
              </p>
              {overlapTerms.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-ink-500">Overlapping concepts:</span>
                  {overlapTerms.map((term) => (
                    <span
                      key={term}
                      className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-medium text-rose-800"
                    >
                      {term}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Side-by-Side Idea Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* New / Flagged Submission */}
            <div className="rounded-xl border border-brand-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-brand-800">
                  Submission Under Review
                </span>
                <span className="text-[11px] text-ink-400">
                  {new Date(submission.createdAt).toLocaleDateString()}
                </span>
              </div>
              <h3 className="text-base font-bold text-ink-900">{submission.projectTitle}</h3>
              <p className="mt-0.5 text-xs text-ink-500">
                {submission.teamName} · {submission.studentName}
                {submission.studentEmail ? ` (${submission.studentEmail})` : ''}
              </p>

              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Problem Statement
                  </p>
                  <p className="mt-1 leading-relaxed text-ink-700">{submission.problemStatement}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Proposed Solution
                  </p>
                  <p className="mt-1 leading-relaxed text-ink-700">{submission.description}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Tech Stack
                  </p>
                  <p className="mt-1 font-mono text-xs text-ink-700">{submission.techStack}</p>
                </div>
              </div>
            </div>

            {/* Existing Matched Submission */}
            <div className="rounded-xl border border-ink-200 bg-ink-50/40 p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-md bg-ink-200/70 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink-700">
                  Existing Matched Idea
                </span>
                {matched && <StatusBadge status={matched.status} compact />}
              </div>
              {matched ? (
                <>
                  <h3 className="text-base font-bold text-ink-900">{matched.projectTitle}</h3>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {matched.teamName} · {matched.studentName}
                    {matched.studentEmail ? ` (${matched.studentEmail})` : ''}
                  </p>
                  <div className="mt-4 space-y-3 text-sm">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                        Problem Statement
                      </p>
                      <p className="mt-1 leading-relaxed text-ink-700">{matched.problemStatement}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                        Proposed Solution
                      </p>
                      <p className="mt-1 leading-relaxed text-ink-700">{matched.description}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                        Tech Stack
                      </p>
                      <p className="mt-1 font-mono text-xs text-ink-700">{matched.techStack}</p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex h-44 items-center justify-center text-center text-sm text-ink-500">
                  This submission has no prior matching project in the form.
                </div>
              )}
            </div>
          </div>

          {/* Student Justification Note */}
          {submission.justificationNote && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-900">
                <MessageSquareText className="h-4 w-4 text-amber-600" />
                Student Justification Note
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-amber-950">
                {submission.justificationNote}
              </p>
            </div>
          )}

          {/* Professor Feedback / Decision Controls */}
          <div className="mt-5 rounded-xl border border-ink-200 bg-white p-4">
            <label htmlFor="prof-feedback-input" className="block text-xs font-bold uppercase tracking-wide text-ink-600">
              Professor Review Feedback
            </label>
            <textarea
              id="prof-feedback-input"
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              disabled={!canReview || submitting}
              placeholder={
                canReview
                  ? 'Add feedback explaining why this proposal was approved or what should be revised...'
                  : 'Read-only view: only an assigned Professor can approve or reject flagged ideas.'
              }
              className="ig-input mt-2 resize-none disabled:bg-ink-50 disabled:text-ink-500"
            />
            {!canReview && (
              <p className="mt-2 text-xs font-medium text-amber-700">
                Class Representatives can view submission status and overlap reports, but cannot override the similarity block.
              </p>
            )}
            {error && (
              <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink-200 bg-ink-50/70 px-6 py-4">
          <button onClick={onClose} className="ig-btn-secondary">
            Close
          </button>
          {canReview && (
            <>
              <button
                id="reject-submission-btn"
                disabled={submitting}
                onClick={() => handleAction('REJECTED')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                Reject & Request Revision
              </button>
              <button
                id="approve-submission-btn"
                disabled={submitting}
                onClick={() => handleAction('APPROVED')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve Proposal
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
