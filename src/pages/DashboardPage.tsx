import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Copy,
  Check,
  Edit3,
  ClipboardCheck,
  ArrowRight,
  Calendar,
  Sparkles,
  FileText,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { SubmissionForm, Submission } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

export const DashboardPage: React.FC = () => {
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const navigate = useNavigate();

  const [forms, setForms] = useState<SubmissionForm[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [seeding, setSeeding] = useState(false);

  const role = user?.role || 'STUDENT';
  const isStaff = role === 'PROFESSOR' || role === 'CR';

  const loadData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    setError(null);
    try {
      if (isStaff) {
        const res = await apiRequest<{ forms: SubmissionForm[] }>('/api/forms');
        setForms(res.forms);
      } else {
        const res = await apiRequest<{ submissions: Submission[] }>('/api/submissions/mine');
        setSubmissions(res.submissions);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setDataLoading(false);
    }
  }, [user, isStaff]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setForms([]);
      setSubmissions([]);
      setDataLoading(false);
      return;
    }
    loadData();
  }, [user, authLoading, loadData]);

  const handleCopyShareLink = (form: SubmissionForm) => {
    const url = `${window.location.origin}/submit/${form.shareCode}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(form.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      await apiRequest('/api/demo/seed', { method: 'POST' });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample course data.');
    } finally {
      setSeeding(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="ig-surface rounded-2xl p-8">
          <h1 className="text-2xl font-extrabold text-ink-900">Your IdeaGuard Dashboard</h1>
          <p className="mt-2 text-sm text-ink-600">
            Sign in to create submission forms, review flagged proposals, or track your submitted project ideas.
          </p>
          <button onClick={openAuthModal} className="ig-btn-primary mt-6 px-6 py-2.5">
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900 sm:text-3xl">
            {isStaff ? 'Course Forms & Review Queue' : 'My Project Submissions'}
          </h1>
          <p className="mt-1 text-sm text-ink-600">
            {isStaff
              ? role === 'PROFESSOR'
                ? 'Manage submission forms, monitor similarity reports, and resolve flagged conflicts.'
                : 'Create and manage course forms. Only assigned Professors can approve flagged conflicts.'
              : 'Enter a course form code to submit an idea or monitor your approval status.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadData}
            className="ig-btn-secondary py-2 text-xs"
            title="Refresh dashboard"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {isStaff && (
            <Link to="/forms/new" className="ig-btn-primary">
              <Plus className="h-4 w-4" />
              Create Form
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          {error}
        </div>
      )}

      {isStaff ? (
        <div className="mt-8">
          {dataLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
            </div>
          ) : forms.length === 0 ? (
            <div className="ig-surface rounded-2xl p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                <FileText className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink-900">No project forms yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-600">
                Create your first course submission form or populate a ready-to-test CS401 capstone form with 3 sample submissions (including 1 flagged conflict).
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link to="/forms/new" className="ig-btn-primary">
                  <Plus className="h-4 w-4" />
                  Create Form
                </Link>
                <button
                  id="seed-sample-data-btn"
                  onClick={handleSeedDemo}
                  disabled={seeding}
                  className="ig-btn-secondary"
                >
                  {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-brand-700" />}
                  Load Sample CS401 Course
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Active Forms', value: forms.filter((f) => f.isActive).length },
                  { label: 'Total Submissions', value: forms.reduce((sum, f) => sum + (f.submissionCount || 0), 0) },
                  {
                    label: 'Pending Review',
                    value: forms.reduce((sum, f) => sum + (f.pendingCount || 0), 0),
                    highlight: true,
                  },
                  { label: 'Auto/Prof Approved', value: forms.reduce((sum, f) => sum + (f.approvedCount || 0), 0) },
                ].map((stat) => (
                  <div key={stat.label} className="ig-surface rounded-2xl p-4">
                    <p className="text-xs font-medium text-ink-500">{stat.label}</p>
                    <p
                      className={`mt-1 font-mono text-2xl font-bold ${
                        stat.highlight && stat.value > 0 ? 'text-amber-700' : 'text-ink-900'
                      }`}
                    >
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {forms.map((form) => (
                  <div key={form.id} className="ig-surface flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-ink-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-800">
                          {form.courseCode}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            form.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-100 text-ink-600'
                          }`}
                        >
                          {form.isActive ? 'Open' : 'Closed'}
                        </span>
                        {(form.pendingCount || 0) > 0 && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            {form.pendingCount} pending review
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2.5 text-lg font-bold text-ink-900">{form.title}</h2>
                      {form.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-600">
                          {form.description}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-ink-100 py-3 text-xs text-ink-600">
                        <span>
                          Threshold:{' '}
                          <strong className="font-mono text-ink-900">
                            {Math.round((form.similarityThreshold ?? 0.7) * 100)}%
                          </strong>
                        </span>
                        <span>
                          Submissions: <strong className="font-mono text-ink-900">{form.submissionCount || 0}</strong>
                        </span>
                        {form.deadline && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-ink-400" />
                            Due {form.deadline}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between rounded-xl bg-ink-50 px-3 py-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-400">
                            Share Code
                          </span>
                          <p className="font-mono text-sm font-bold text-brand-800">{form.shareCode}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleCopyShareLink(form)}
                            className="inline-flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"
                          >
                            {copiedId === form.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy Link
                              </>
                            )}
                          </button>
                          <Link
                            to={`/submit/${form.shareCode}`}
                            className="rounded-lg border border-ink-200 bg-white p-1.5 text-ink-600 hover:bg-ink-100"
                            title="Preview student submission page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
                      <Link to={`/forms/${form.id}/review`} className="ig-btn-primary flex-1 py-2 text-xs">
                        <ClipboardCheck className="h-4 w-4" />
                        {role === 'PROFESSOR' ? 'Open Review Queue' : 'View Submissions'}
                      </Link>
                      <Link to={`/forms/${form.id}/edit`} className="ig-btn-secondary py-2 text-xs">
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) navigate(`/submit/${encodeURIComponent(joinCode.trim().toUpperCase())}`);
            }}
            className="ig-surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center"
          >
            <div className="flex-1">
              <label htmlFor="dash-join-code" className="text-xs font-bold uppercase tracking-wider text-ink-500">
                Join a Submission Form
              </label>
              <input
                id="dash-join-code"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter course share code (e.g. CS401-IG)"
                className="ig-input mt-1.5 font-mono uppercase tracking-wider"
              />
            </div>
            <button type="submit" className="ig-btn-primary shrink-0 sm:mt-5">
              Open Form
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {dataLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
            </div>
          ) : submissions.length === 0 ? (
            <div className="ig-surface rounded-2xl p-10 text-center">
              <h2 className="text-lg font-bold text-ink-900">You haven't submitted any ideas yet</h2>
              <p className="mt-1 text-sm text-ink-600">
                Enter the share code provided by your Professor or Class Representative above to submit your first project proposal.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                const pct = Math.round((sub.maxSimilarityScore || 0) * 100);
                return (
                  <div key={sub.id} className="ig-surface rounded-2xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={sub.status} />
                          {sub.courseCode && (
                            <span className="rounded-md bg-ink-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-700">
                              {sub.courseCode}
                            </span>
                          )}
                          <span className="font-mono text-xs font-semibold text-ink-500">
                            {pct}% similarity
                          </span>
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-ink-900">{sub.projectTitle}</h3>
                        <p className="text-xs text-ink-500">
                          {sub.teamName} · {sub.formTitle}
                        </p>
                      </div>
                      {sub.shareCode && (
                        <Link
                          to={`/submit/${sub.shareCode}?edit=${sub.id}`}
                          className="ig-btn-secondary py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Revise / Resubmit
                        </Link>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-ink-600">{sub.description}</p>

                    {sub.professorFeedback && (
                      <div className="mt-3 rounded-xl border border-ink-200 bg-ink-50 px-3.5 py-2.5 text-xs text-ink-700">
                        <strong className="text-ink-900">Professor feedback:</strong> {sub.professorFeedback}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
