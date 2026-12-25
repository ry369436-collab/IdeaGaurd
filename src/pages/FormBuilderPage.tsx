import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { CustomField, SubmissionForm } from '../lib/types';

export const FormBuilderPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();

  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [professorEmail, setProfessorEmail] = useState('');
  const [thresholdPct, setThresholdPct] = useState(70);
  const [isActive, setIsActive] = useState(true);
  const [revealMatchedContact, setRevealMatchedContact] = useState(false);
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [savedForm, setSavedForm] = useState<SubmissionForm | null>(null);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isProfessor = user?.role === 'PROFESSOR';
  const isStaff = user?.role === 'PROFESSOR' || user?.role === 'CR';

  useEffect(() => {
    if (!isEdit || !id || !user) return;
    setLoading(true);
    apiRequest<{ form: SubmissionForm }>(`/api/forms/${id}`)
      .then(({ form }) => {
        setTitle(form.title);
        setCourseCode(form.courseCode);
        setDescription(form.description || '');
        setDeadline(form.deadline || '');
        setProfessorEmail(form.professorEmail || '');
        setThresholdPct(Math.round((form.similarityThreshold ?? 0.7) * 100));
        setIsActive(Boolean(form.isActive));
        setRevealMatchedContact(Boolean(form.revealMatchedContact));
        setCustomFields(form.customFields || []);
        setSavedForm(form);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load form.'))
      .finally(() => setLoading(false));
  }, [isEdit, id, user]);

  const addField = () => {
    setCustomFields((prev) => [
      ...prev,
      {
        id: `field_${Date.now()}`,
        label: '',
        fieldType: 'text',
        isRequired: false,
        options: [],
        orderIndex: prev.length,
      },
    ]);
  };

  const updateField = (index: number, patch: Partial<CustomField>) => {
    setCustomFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const removeField = (index: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !courseCode.trim()) {
      setError('Form title and course code are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        courseCode: courseCode.trim().toUpperCase(),
        description: description.trim(),
        deadline,
        professorEmail: professorEmail.trim(),
        similarityThreshold: thresholdPct / 100,
        isActive,
        revealMatchedContact,
        customFields: customFields.map((f, idx) => ({
          ...f,
          label: f.label.trim() || `Question ${idx + 1}`,
          orderIndex: idx,
        })),
      };

      const res = isEdit && id
        ? await apiRequest<{ form: SubmissionForm }>(`/api/forms/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest<{ form: SubmissionForm }>('/api/forms', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      setSavedForm(res.form);
      if (!isEdit) {
        navigate(`/forms/${res.form.id}/edit`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save form.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="ig-surface rounded-2xl p-8">
          <h1 className="text-xl font-bold text-ink-900">Sign in to build a form</h1>
          <p className="mt-2 text-sm text-ink-600">Only signed-in Professors and CRs can create submission forms.</p>
          <button onClick={openAuthModal} className="ig-btn-primary mt-5">Sign In</button>
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="ig-surface rounded-2xl p-8">
          <h1 className="text-xl font-bold text-ink-900">Faculty or CR access required</h1>
          <p className="mt-2 text-sm text-ink-600">
            Sign in with a Professor or Class Representative account to create submission forms.
          </p>
          <Link to="/dashboard" className="ig-btn-secondary mt-5">Back to Dashboard</Link>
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

  const shareUrl = savedForm ? `${window.location.origin}/submit/${savedForm.shareCode}` : '';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900 sm:text-3xl">
            {isEdit ? 'Edit Submission Form' : 'Create Project Submission Form'}
          </h1>
          <p className="mt-1 text-sm text-ink-600">
            Configure course details, custom fields, and semantic originality screening rules.
          </p>
        </div>
        {savedForm && (
          <Link to={`/forms/${savedForm.id}/review`} className="ig-btn-secondary text-xs">
            Open Review Queue
          </Link>
        )}
      </div>

      {/* Share Link Banner */}
      {savedForm && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-800">
              Shareable Student Link & Code
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-ink-900">
              Code: {savedForm.shareCode}{' '}
              <span className="ml-2 font-normal text-ink-600">({shareUrl})</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(shareUrl).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="ig-btn-primary shrink-0 py-2 text-xs"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Link Copied' : 'Copy Share Link'}
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-6 space-y-6">
        {/* Core Info */}
        <section className="ig-surface rounded-2xl p-6">
          <h2 className="text-base font-bold text-ink-900">Form Details</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="form-title" className="block text-xs font-semibold text-ink-700">
                Form Title *
              </label>
              <input
                id="form-title"
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. CS401 Capstone Project Proposals"
                className="ig-input mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="form-course-code" className="block text-xs font-semibold text-ink-700">
                Course Code *
              </label>
              <input
                id="form-course-code"
                required
                type="text"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                placeholder="e.g. CS401"
                className="ig-input mt-1.5 font-mono uppercase"
              />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="form-desc" className="block text-xs font-semibold text-ink-700">
              Description & Guidelines
            </label>
            <textarea
              id="form-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline team size, deliverable expectations, and originality rules..."
              className="ig-input mt-1.5 resize-y"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="form-deadline" className="block text-xs font-semibold text-ink-700">
                Submission Deadline
              </label>
              <input
                id="form-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="ig-input mt-1.5"
              />
            </div>
            {!isProfessor && (
              <div>
                <label htmlFor="form-prof-email" className="block text-xs font-semibold text-ink-700">
                  Assigned Professor Email
                </label>
                <input
                  id="form-prof-email"
                  type="email"
                  value={professorEmail}
                  onChange={(e) => setProfessorEmail(e.target.value)}
                  placeholder="professor@university.edu"
                  className="ig-input mt-1.5"
                />
                <p className="mt-1 text-[11px] text-ink-500">
                  Only the assigned Professor can approve flagged 70%+ submissions.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Similarity & Privacy Controls */}
        <section className="ig-surface rounded-2xl p-6">
          <h2 className="text-base font-bold text-ink-900">Originality & Privacy Rules</h2>
          <div className="mt-4 space-y-5">
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="form-threshold" className="flex items-center gap-2 text-xs font-semibold text-ink-700">
                  Similarity Flag Threshold
                  {!isProfessor && <Lock className="h-3.5 w-3.5 text-ink-400" />}
                </label>
                <span className="rounded-md bg-brand-50 px-2.5 py-0.5 font-mono text-sm font-bold text-brand-800">
                  {thresholdPct}%
                </span>
              </div>
              <input
                id="form-threshold"
                type="range"
                min={30}
                max={95}
                step={5}
                disabled={!isProfessor}
                value={thresholdPct}
                onChange={(e) => setThresholdPct(Number(e.target.value))}
                className="mt-2 w-full accent-brand-700 disabled:opacity-50"
              />
              <p className="mt-1 text-xs text-ink-500">
                {isProfessor
                  ? 'Submissions scoring below this threshold auto-approve. Scores at or above require your manual review.'
                  : 'Default threshold is locked at 70% for Class Representatives. A Professor can adjust it.'}
              </p>
            </div>

            <div className="flex flex-col gap-3 border-t border-ink-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-800">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-600"
                />
                <span>Accepting new student submissions</span>
              </label>

              <label className={`flex items-center gap-2.5 text-sm ${isProfessor ? 'cursor-pointer text-ink-800' : 'text-ink-400'}`}>
                <input
                  type="checkbox"
                  disabled={!isProfessor}
                  checked={revealMatchedContact}
                  onChange={(e) => setRevealMatchedContact(e.target.checked)}
                  className="h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-600 disabled:opacity-50"
                />
                <span>Show matched team name on student conflict warning</span>
              </label>
            </div>
          </div>
        </section>

        {/* Custom Fields Builder */}
        <section className="ig-surface rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-ink-900">Custom Form Fields</h2>
              <p className="text-xs text-ink-500">
                Standard project fields (Team Name, Title, Problem Statement, Description, Tech Stack) are included automatically.
              </p>
            </div>
            <button type="button" onClick={addField} className="ig-btn-secondary py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Field
            </button>
          </div>

          {customFields.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-ink-300 bg-ink-50/50 py-6 text-center text-xs text-ink-500">
              No extra fields added yet. Click "+ Add Field" to collect research tracks, repository URLs, or faculty mentor preferences.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {customFields.map((field, idx) => (
                <div key={field.id} className="rounded-xl border border-ink-200 bg-ink-50/40 p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-5">
                      <label className="text-[11px] font-semibold text-ink-600">Field Label</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateField(idx, { label: e.target.value })}
                        placeholder="e.g. Research Track"
                        className="ig-input mt-1 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-[11px] font-semibold text-ink-600">Type</label>
                      <select
                        value={field.fieldType}
                        onChange={(e) =>
                          updateField(idx, { fieldType: e.target.value as CustomField['fieldType'] })
                        }
                        className="ig-input mt-1 py-2 text-sm"
                      >
                        <option value="text">Short Text</option>
                        <option value="textarea">Long Text</option>
                        <option value="select">Dropdown Select</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:col-span-4 sm:pb-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
                        <input
                          type="checkbox"
                          checked={field.isRequired}
                          onChange={(e) => updateField(idx, { isRequired: e.target.checked })}
                          className="h-4 w-4 rounded border-ink-300 text-brand-700"
                        />
                        Required
                      </label>
                      <button
                        type="button"
                        onClick={() => removeField(idx)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        aria-label="Remove custom field"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {field.fieldType === 'select' && (
                    <div className="mt-3">
                      <label className="text-[11px] font-semibold text-ink-600">
                        Dropdown Options (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={field.options.join(', ')}
                        onChange={(e) =>
                          updateField(idx, {
                            options: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="AI & ML, Web Systems, Cybersecurity, IoT"
                        className="ig-input mt-1 py-2 text-sm"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex items-center justify-end gap-3">
          <Link to="/dashboard" className="ig-btn-secondary">Cancel</Link>
          <button id="save-form-btn" type="submit" disabled={saving} className="ig-btn-primary px-6">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Save Changes' : 'Create Form & Generate Share Code'}
          </button>
        </div>
      </form>
    </div>
  );
};
