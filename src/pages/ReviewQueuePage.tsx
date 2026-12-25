import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Eye, Loader2, AlertCircle, Lock, Copy, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { Submission, SubmissionForm, SubmissionStatus } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';
import { ComparisonModal } from '../components/ComparisonModal';

type FilterTab = 'ALL' | SubmissionStatus;

export const ReviewQueuePage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { user, openAuthModal } = useAuth();

  const [form, setForm] = useState<SubmissionForm | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [canReview, setCanReview] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [selected, setSelected] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadQueue = useCallback(async () => {
    if (!user || !id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        form: SubmissionForm;
        submissions: Submission[];
        canReview: boolean;
      }>(`/api/forms/${id}/submissions`);
      setForm(res.form);
      setSubmissions(res.submissions);
      setCanReview(res.canReview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load review queue.');
    } finally {
      setLoading(false);
    }
  }, [user, id]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleDecision = async (submissionId: string, decision: 'APPROVED' | 'REJECTED', feedback: string) => {
    await apiRequest(`/api/submissions/${submissionId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, feedback }),
    });
    await loadQueue();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="ig-surface rounded-2xl p-8">
          <h1 className="text-xl font-bold text-ink-900">Sign in to review submissions</h1>
          <button onClick={openAuthModal} className="ig-btn-primary mt-5">Sign In</button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="ig-surface rounded-2xl p-8">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
          <h1 className="mt-3 text-lg font-bold text-ink-900">Cannot open review queue</h1>
          <p className="mt-1 text-sm text-ink-600">{error || 'Form not found.'}</p>
          <Link to="/dashboard" className="ig-btn-secondary mt-5">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  const thresholdPct = Math.round((form.similarityThreshold ?? 0.7) * 100);
  const filtered = filter === 'ALL' ? submissions : submissions.filter((s) => s.status === filter);
  const counts = {
    ALL: submissions.length,
    PENDING_APPROVAL: submissions.filter((s) => s.status === 'PENDING_APPROVAL').length,
    APPROVED: submissions.filter((s) => s.status === 'APPROVED').length,
    REJECTED: submissions.filter((s) => s.status === 'REJECTED').length,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-ink-100 px-2 py-0.5 font-mono text-xs font-bold text-ink-800">
              {form.courseCode}
            </span>
            <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-semibold text-brand-800">
              Threshold: {thresholdPct}%
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-ink-900 sm:text-3xl">{form.title}</h1>
          <p className="mt-1 text-sm text-ink-600">
            Inspect similarity scores, compare flagged ideas side-by-side, and record review decisions.
          </p>
        </div>

        <button
          onClick={() => {
            navigator.clipboard.writeText(`${window.location.origin}/submit/${form.shareCode}`).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="ig-btn-secondary shrink-0 text-xs"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied Link' : `Share Code: ${form.shareCode}`}
        </button>
      </div>

      {!canReview && (
        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-600" />
          Read-only view: Class Representatives can monitor submissions and overlap reports, while only assigned Professors can approve or reject flagged proposals.
        </div>
      )}

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            { id: 'ALL', label: 'All' },
            { id: 'PENDING_APPROVAL', label: 'Pending Approval' },
            { id: 'APPROVED', label: 'Approved' },
            { id: 'REJECTED', label: 'Rejected' },
          ] as { id: FilterTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              filter === tab.id
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50'
            }`}
          >
            {tab.label}
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                filter === tab.id ? 'bg-white/20 text-white' : 'bg-ink-100 text-ink-600'
              }`}
            >
              {counts[tab.id]}
            </span>
          </button>
        ))}
      </div>

      {/* Submissions Table */}
      <div className="ig-surface mt-5 overflow-hidden rounded-2xl">
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-sm text-ink-500">
            No submissions match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink-200 bg-ink-50/70 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3.5">Project & Team</th>
                  <th className="px-4 py-3.5">Similarity</th>
                  <th className="px-4 py-3.5">Matched Proposal</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {filtered.map((sub) => {
                  const pct = Math.round((sub.maxSimilarityScore || 0) * 100);
                  const isHigh = pct >= thresholdPct;
                  const isMod = !isHigh && pct >= 50;
                  return (
                    <tr key={sub.id} className="transition hover:bg-ink-50/50">
                      <td className="px-5 py-4">
                        <p className="font-bold text-ink-900">{sub.projectTitle}</p>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {sub.teamName} · {sub.studentName}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                              isHigh
                                ? 'bg-rose-100 text-rose-800'
                                : isMod
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {pct}%
                          </span>
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-ink-100 sm:block">
                            <div
                              className={`h-full rounded-full ${
                                isHigh ? 'bg-rose-600' : isMod ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[220px] px-4 py-4 text-xs text-ink-600">
                        {sub.matchedProjectTitle ? (
                          <span className="line-clamp-2">{sub.matchedProjectTitle}</span>
                        ) : (
                          <span className="text-ink-400">None</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => setSelected(sub)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 transition hover:bg-ink-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {sub.status === 'PENDING_APPROVAL' && canReview ? 'Review' : 'Compare'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <ComparisonModal
          submission={selected}
          thresholdPercentage={thresholdPct}
          canReview={canReview}
          onClose={() => setSelected(null)}
          onDecision={handleDecision}
        />
      )}
    </div>
  );
};
