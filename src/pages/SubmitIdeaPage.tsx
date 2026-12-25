import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  ScanSearch,
  CheckCircle2,
  AlertTriangle,
  Send,
  Loader2,
  AlertCircle,
  Calendar,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, apiUrl, ApiError } from '../lib/api';
import type { SubmissionForm, SimilarityCheckResult, Submission } from '../lib/types';
import { SimilarityGauge } from '../components/SimilarityGauge';
import { StatusBadge } from '../components/StatusBadge';

export const SubmitIdeaPage: React.FC = () => {
  const { shareCode = '' } = useParams<{ shareCode: string }>();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const { user, openAuthModal } = useAuth();

  const [form, setForm] = useState<SubmissionForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [teamName, setTeamName] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [description, setDescription] = useState('');
  const [techStack, setTechStack] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [justificationNote, setJustificationNote] = useState('');

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<SimilarityCheckResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Submission | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    fetch(apiUrl(`/api/forms/code/${encodeURIComponent(shareCode.trim().toUpperCase())}`))
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Form not found.');
        setForm(json.form);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Unable to load form.'))
      .finally(() => setLoading(false));
  }, [shareCode]);

  // If editing an existing submission, populate fields once signed in
  useEffect(() => {
    if (!editId || !user) return;
    apiRequest<{ submission: Submission }>(`/api/submissions/${editId}`)
      .then(({ submission }) => {
        setTeamName(submission.teamName || '');
        setProjectTitle(submission.projectTitle || '');
        setProblemStatement(submission.problemStatement || '');
        setDescription(submission.description || '');
        setTechStack(submission.techStack || '');
        setCustomAnswers(submission.customAnswers || {});
        setJustificationNote(submission.justificationNote || '');
      })
      .catch((err) => console.error('Could not load submission for editing:', err));
  }, [editId, user]);

  const invalidateCheck = () => {
    if (checkResult) setCheckResult(null);
  };

  const ensureSignedIn = (): boolean => {
    if (user) return true;
    openAuthModal();
    return false;
  };

  const handleCheckSimilarity = async () => {
    setError(null);
    if (!projectTitle.trim() || !problemStatement.trim() || !description.trim()) {
      setError('Please fill in Project Title, Problem Statement, and Description before checking similarity.');
      return;
    }
    if (!form) return;
    if (!ensureSignedIn()) return;

    setChecking(true);
    try {
      const res = await apiRequest<SimilarityCheckResult>('/api/submissions/check', {
        method: 'POST',
        body: JSON.stringify({
          formId: form.id,
          excludeSubmissionId: editId || undefined,
          projectTitle: projectTitle.trim(),
          problemStatement: problemStatement.trim(),
          description: description.trim(),
          techStack: techStack.trim(),
        }),
      });
      setCheckResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Similarity check failed.');
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (requestApproval: boolean) => {
    setError(null);
    if (!form) return;
    if (!teamName.trim() || !projectTitle.trim() || !problemStatement.trim() || !description.trim() || !techStack.trim()) {
      setError('Please complete all required project fields.');
      return;
    }
    if (!ensureSignedIn()) return;

    setSubmitting(true);
    try {
      const res = await apiRequest<{ submission: Submission }>('/api/submissions', {
        method: 'POST',
        body: JSON.stringify({
          formId: form.id,
          submissionId: editId || undefined,
          teamName: teamName.trim(),
          projectTitle: projectTitle.trim(),
          problemStatement: problemStatement.trim(),
          description: description.trim(),
          techStack: techStack.trim(),
          customAnswers,
          justificationNote: justificationNote.trim(),
          requestApproval,
        }),
      });
      setCompleted(res.submission);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.similarity) {
        const sim = err.data.similarity as SimilarityCheckResult;
        setCheckResult({
          ...sim,
          provider: 'server',
          thresholdPercentage: Math.round((form.similarityThreshold ?? 0.7) * 100),
          level: 'HIGH',
          isFlagged: true,
        });
      }
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
      </div>
    );
  }

  if (loadError || !form) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="ig-surface rounded-2xl p-8">
          <h1 className="text-xl font-bold text-ink-900">Form not found</h1>
          <p className="mt-2 text-sm text-ink-600">{loadError || 'Double-check your share code and try again.'}</p>
          <Link to="/" className="ig-btn-primary mt-6">Back to Home</Link>
        </div>
      </div>
    );
  }

  const thresholdPct = Math.round((form.similarityThreshold ?? 0.7) * 100);

  if (completed) {
    const pct = Math.round((completed.maxSimilarityScore || 0) * 100);
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="ig-surface rounded-2xl p-8 text-center">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
              completed.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {completed.status === 'APPROVED' ? (
              <CheckCircle2 className="h-7 w-7" />
            ) : (
              <AlertTriangle className="h-7 w-7" />
            )}
          </div>

          <div className="mt-4 flex justify-center">
            <StatusBadge status={completed.status} />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-ink-900">
            {completed.status === 'APPROVED'
              ? 'Proposal Accepted Automatically'
              : 'Submitted for Professor Approval'}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
            {completed.status === 'APPROVED'
              ? `"${completed.projectTitle}" scored ${pct}% similarity—below the ${thresholdPct}% limit—and is now approved.`
              : `"${completed.projectTitle}" scored ${pct}% similarity and is queued for your Professor to review alongside your justification note.`}
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/dashboard" className="ig-btn-primary">
              Track Status on Dashboard
            </Link>
            <button
              onClick={() => {
                setCompleted(null);
                setCheckResult(null);
              }}
              className="ig-btn-secondary"
            >
              Submit Another Proposal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" />
        Back
      </Link>

      {/* Form Header */}
      <div className="ig-surface mt-4 rounded-2xl p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-ink-100 px-2.5 py-0.5 font-mono text-xs font-bold text-ink-800">
            {form.courseCode}
          </span>
          <span className="rounded-md bg-brand-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-800">
            Code: {form.shareCode}
          </span>
          <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">
            Threshold: {thresholdPct}%
          </span>
          {form.deadline && (
            <span className="inline-flex items-center gap-1 text-xs text-ink-500">
              <Calendar className="h-3.5 w-3.5" />
              Due {form.deadline}
            </span>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold text-ink-900 sm:text-3xl">{form.title}</h1>
        {form.description && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-600">{form.description}</p>}
        {!form.isActive && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            This form is currently closed and not accepting new submissions.
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Submission Form */}
        <div className="ig-surface rounded-2xl p-6 lg:col-span-7">
          <h2 className="text-base font-bold text-ink-900">
            {editId ? 'Revise Project Proposal' : 'Project Proposal Details'}
          </h2>
          <p className="mt-0.5 text-xs text-ink-500">
            Run the similarity check after filling in your idea. You can revise freely until it clears the {thresholdPct}% threshold.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="sub-team" className="block text-xs font-semibold text-ink-700">
                Team / Student Name *
              </label>
              <input
                id="sub-team"
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Team Alpha"
                className="ig-input mt-1.5"
              />
            </div>

            <div>
              <label htmlFor="sub-title" className="block text-xs font-semibold text-ink-700">
                Project Title *
              </label>
              <input
                id="sub-title"
                type="text"
                value={projectTitle}
                onChange={(e) => {
                  setProjectTitle(e.target.value);
                  invalidateCheck();
                }}
                placeholder="Clear, descriptive title for your project"
                className="ig-input mt-1.5"
              />
            </div>

            <div>
              <label htmlFor="sub-problem" className="block text-xs font-semibold text-ink-700">
                Problem Statement *
              </label>
              <textarea
                id="sub-problem"
                rows={3}
                value={problemStatement}
                onChange={(e) => {
                  setProblemStatement(e.target.value);
                  invalidateCheck();
                }}
                placeholder="What specific real-world or academic problem does your project solve?"
                className="ig-input mt-1.5 resize-y"
              />
            </div>

            <div>
              <label htmlFor="sub-desc" className="block text-xs font-semibold text-ink-700">
                Abstract / Proposed Solution *
              </label>
              <textarea
                id="sub-desc"
                rows={4}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  invalidateCheck();
                }}
                placeholder="Describe how your solution works, key features, and methodology..."
                className="ig-input mt-1.5 resize-y"
              />
            </div>

            <div>
              <label htmlFor="sub-stack" className="block text-xs font-semibold text-ink-700">
                Tech Stack *
              </label>
              <input
                id="sub-stack"
                type="text"
                value={techStack}
                onChange={(e) => {
                  setTechStack(e.target.value);
                  invalidateCheck();
                }}
                placeholder="e.g. Python, React, FastAPI, OpenCV, PostgreSQL"
                className="ig-input mt-1.5"
              />
            </div>

            {/* Custom Fields */}
            {(form.customFields || []).map((field) => (
              <div key={field.id}>
                <label className="block text-xs font-semibold text-ink-700">
                  {field.label} {field.isRequired ? '*' : ''}
                </label>
                {field.fieldType === 'textarea' ? (
                  <textarea
                    rows={2}
                    value={customAnswers[field.id] || ''}
                    onChange={(e) => setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))}
                    className="ig-input mt-1.5 resize-y"
                  />
                ) : field.fieldType === 'select' ? (
                  <select
                    value={customAnswers[field.id] || ''}
                    onChange={(e) => setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))}
                    className="ig-input mt-1.5"
                  >
                    <option value="">Select an option...</option>
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={customAnswers[field.id] || ''}
                    onChange={(e) => setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))}
                    className="ig-input mt-1.5"
                  />
                )}
              </div>
            ))}
          </div>

          {error && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink-100 pt-5">
            <button
              id="check-similarity-btn"
              type="button"
              disabled={!form.isActive || checking}
              onClick={handleCheckSimilarity}
              className="ig-btn-primary px-5 py-2.5"
            >
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
              {checking ? 'Analyzing Overlap...' : 'Check Similarity'}
            </button>

            {checkResult && !checkResult.isFlagged && (
              <button
                id="final-submit-btn"
                type="button"
                disabled={submitting || !form.isActive}
                onClick={() => handleSubmit(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit & Auto-Approve
              </button>
            )}
          </div>
        </div>

        {/* Right: Similarity Gauge & Conflict Resolution Card */}
        <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <div className="ig-surface rounded-2xl p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink-900">
              <ShieldCheck className="h-4 w-4 text-brand-700" />
              Semantic Originality Report
            </h2>

            {!checkResult ? (
              <div className="py-8 text-center">
                <SimilarityGauge percentage={0} thresholdPercentage={thresholdPct} size="md" label={`Limit: ${thresholdPct}%`} />
                <p className="mt-4 text-xs leading-relaxed text-ink-500">
                  Click <strong>Check Similarity</strong> to compare your title, problem statement, description, and tech stack against prior submissions in <strong>{form.courseCode}</strong>.
                </p>
              </div>
            ) : (
              <div className="mt-4">
                <SimilarityGauge
                  percentage={checkResult.percentage}
                  thresholdPercentage={checkResult.thresholdPercentage}
                  size="lg"
                />

                {!checkResult.isFlagged ? (
                  <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {checkResult.isFirstSubmission
                        ? 'First submission in this form!'
                        : 'Clear for automatic approval'}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                      {checkResult.isFirstSubmission
                        ? 'No prior ideas exist yet. Your proposal scores 0% overlap and will be approved immediately.'
                        : `Your idea scored ${checkResult.percentage}%, below the ${checkResult.thresholdPercentage}% conflict limit. Click "Submit & Auto-Approve" to lock it in.`}
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                      Similarity Block ({checkResult.percentage}% ≥ {checkResult.thresholdPercentage}%)
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-rose-800">
                      This idea closely overlaps with an existing proposal. Revise your text to lower similarity, or request manual Professor review below.
                    </p>

                    <div className="mt-4">
                      <label htmlFor="justification-note" className="block text-xs font-bold text-rose-950">
                        Justification Note (optional)
                      </label>
                      <textarea
                        id="justification-note"
                        rows={3}
                        value={justificationNote}
                        onChange={(e) => setJustificationNote(e.target.value)}
                        placeholder="Explain how your methodology, dataset, or scope differs from the matched project..."
                        className="ig-input mt-1.5 bg-white text-xs"
                      />
                    </div>

                    <button
                      id="request-prof-approval-btn"
                      type="button"
                      disabled={submitting || !form.isActive}
                      onClick={() => handleSubmit(true)}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-800 disabled:opacity-50"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Request Professor Approval
                    </button>
                  </div>
                )}

                {/* Conflicting Matches List */}
                {checkResult.matches.length > 0 && (
                  <div className="mt-5 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">
                      Closest Existing Proposals
                    </p>
                    {checkResult.matches.slice(0, 3).map((m) => (
                      <div key={m.id} className="rounded-xl border border-ink-200 bg-ink-50/60 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-ink-900">{m.projectTitle}</p>
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                              m.percentage >= checkResult.thresholdPercentage
                                ? 'bg-rose-100 text-rose-800'
                                : m.percentage >= 50
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {m.percentage}%
                          </span>
                        </div>
                        {m.teamName && (
                          <p className="mt-0.5 text-[11px] text-ink-500">Team: {m.teamName}</p>
                        )}
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-ink-600">
                          {m.snippet}
                        </p>
                        {m.overlapTerms.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {m.overlapTerms.slice(0, 5).map((t) => (
                              <span
                                key={t}
                                className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-ink-600 ring-1 ring-ink-200"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
