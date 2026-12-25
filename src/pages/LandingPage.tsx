import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  FilePlus2,
  ScanSearch,
  Scale,
  CheckCircle2,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiUrl } from '../lib/api';
import { SimilarityGauge } from '../components/SimilarityGauge';

const DEMO_PRESETS = [
  {
    label: 'Duplicate Attendance Idea',
    existingTitle: 'Smart Classroom Attendance System Using Facial Recognition',
    newTitle: 'Automated Student Attendance Using Face Detection Camera',
    existingDesc: 'Automated webcam face recognition platform that identifies students and records attendance logs on a faculty dashboard.',
    newDesc: 'Real-time classroom attendance system using computer vision facial recognition from webcam video to log student attendance automatically.',
  },
  {
    label: 'Distinct Original Idea',
    existingTitle: 'Smart Classroom Attendance System Using Facial Recognition',
    newTitle: 'LoRaWAN Urban Flash Flood Early Warning Network',
    existingDesc: 'Automated webcam face recognition platform that identifies students and records attendance logs on a faculty dashboard.',
    newDesc: 'Ultrasonic IoT water sensors inside storm drains send depth telemetry over LoRaWAN to trigger localized SMS flood alerts.',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const [shareCode, setShareCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);
  const [demoScore, setDemoScore] = useState(84);
  const [demoTerms, setDemoTerms] = useState<string[]>(['attendance', 'classroom', 'facial', 'recognition', 'webcam']);

  useEffect(() => {
    const preset = DEMO_PRESETS[presetIdx];
    let cancelled = false;
    fetch(apiUrl('/api/demo/compare'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ideaA: {
          projectTitle: preset.newTitle,
          problemStatement: preset.newDesc,
          description: preset.newDesc,
          techStack: '',
        },
        ideaB: {
          projectTitle: preset.existingTitle,
          problemStatement: preset.existingDesc,
          description: preset.existingDesc,
          techStack: '',
        },
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && typeof data.percentage === 'number') {
          setDemoScore(data.percentage);
          setDemoTerms(Array.isArray(data.overlapTerms) ? data.overlapTerms : []);
        }
      })
      .catch(() => {
        // Fallback static values already rendered
      });
    return () => {
      cancelled = true;
    };
  }, [presetIdx]);

  const handleJoinForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = shareCode.trim().toUpperCase();
    if (!cleaned) {
      setCodeError('Please enter a valid form code (e.g., CS401-IG).');
      return;
    }
    setCodeError('');
    navigate(`/submit/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Hero Section */}
      <section className="border-b border-ink-200/80 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-7">
            <h1 className="text-4xl font-extrabold tracking-tight text-ink-900 sm:text-5xl sm:leading-[1.08]">
              Keep every class project idea original before review begins.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-600 sm:text-lg">
              IdeaGuard screens student project proposals in real time against earlier submissions in the same course form—auto-approving distinct ideas and routing overlapping proposals to the professor with side-by-side comparisons.
            </p>

            {/* Quick Join Form Code Card */}
            <form
              onSubmit={handleJoinForm}
              className="mt-8 rounded-2xl border border-ink-200 bg-ink-50/70 p-4 sm:max-w-lg"
            >
              <label htmlFor="landing-form-code" className="block text-xs font-bold uppercase tracking-wider text-ink-600">
                Students · Enter Form Code
              </label>
              <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="landing-form-code"
                  type="text"
                  value={shareCode}
                  onChange={(e) => {
                    setShareCode(e.target.value.toUpperCase());
                    setCodeError('');
                  }}
                  placeholder="e.g. CS401-IG"
                  className="ig-input flex-1 font-mono uppercase tracking-wider"
                />
                <button id="landing-open-form-btn" type="submit" className="ig-btn-primary shrink-0 px-5">
                  Open Form
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              {codeError && <p className="mt-1.5 text-xs font-medium text-rose-700">{codeError}</p>}
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {user ? (
                <button onClick={() => navigate('/dashboard')} className="ig-btn-secondary px-5 py-2.5">
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button id="hero-signin-btn" onClick={openAuthModal} className="ig-btn-secondary px-5 py-2.5">
                  Professor / CR Sign In
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-500">
                <Lock className="h-3.5 w-3.5 text-ink-400" />
                Peer student emails stay private by default
              </span>
            </div>
          </div>

          {/* Interactive Semantic Screening Preview Card */}
          <div className="lg:col-span-5">
            <div className="ig-surface overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-ink-100 bg-ink-50/70 px-5 py-3">
                <div className="flex items-center gap-2 text-xs font-bold text-ink-800">
                  <Sparkles className="h-4 w-4 text-brand-700" />
                  Live Similarity Preview
                </div>
                <div className="flex gap-1">
                  {DEMO_PRESETS.map((p, i) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setPresetIdx(i)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        presetIdx === i
                          ? 'bg-ink-900 text-white'
                          : 'bg-white text-ink-600 ring-1 ring-ink-200 hover:bg-ink-100'
                      }`}
                    >
                      {i === 0 ? 'Conflict' : 'Original'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5">
                <SimilarityGauge percentage={demoScore} thresholdPercentage={70} size="md" />

                <div className="mt-5 space-y-2.5">
                  <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Existing Submission</p>
                    <p className="mt-0.5 text-xs font-semibold text-ink-900">
                      {DEMO_PRESETS[presetIdx].existingTitle}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl border p-3 ${
                      demoScore >= 70
                        ? 'border-rose-200 bg-rose-50/60'
                        : 'border-emerald-200 bg-emerald-50/60'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink-500">New Student Proposal</p>
                    <p className="mt-0.5 text-xs font-semibold text-ink-900">
                      {DEMO_PRESETS[presetIdx].newTitle}
                    </p>
                  </div>
                </div>

                {demoTerms.length > 0 && demoScore >= 30 && (
                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-ink-500">Shared concepts:</span>
                    {demoTerms.slice(0, 5).map((term) => (
                      <span
                        key={term}
                        className="rounded-md border border-ink-200 bg-ink-50 px-2 py-0.5 font-mono text-[10px] font-medium text-ink-700"
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold text-ink-900 sm:text-3xl">How IdeaGuard works</h2>
          <p className="mt-2 text-sm text-ink-600 sm:text-base">
            Three clear roles with strict server-side approval controls—so Class Representatives can collect proposals efficiently while Professors remain the final authority on flagged conflicts.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="ig-surface rounded-2xl p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink-900">1. Create a course form</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">
              Professors and Class Representatives configure deadlines, custom fields, and share a unique link or code with students. Default threshold is 70%.
            </p>
          </div>

          <div className="ig-surface rounded-2xl p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <ScanSearch className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink-900">2. Instant semantic screening</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">
              Before finalizing, students run a similarity check comparing their title, problem statement, solution, and stack against all existing ideas in that form.
            </p>
          </div>

          <div className="ig-surface rounded-2xl p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Scale className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink-900">3. Resolve conflicts fairly</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">
              Ideas under 70% auto-approve instantly. Flagged ideas enter the professor review queue side-by-side with the student's differentiation note.
            </p>
          </div>
        </div>

        {/* Role Permissions Summary */}
        <div className="mt-10 grid grid-cols-1 gap-4 rounded-2xl border border-ink-200 bg-white p-6 sm:grid-cols-3">
          {[
            {
              role: 'Professor',
              items: ['Create, edit, and close forms', 'Adjust similarity threshold', 'Approve or reject flagged ideas'],
            },
            {
              role: 'Class Representative (CR)',
              items: ['Create and edit course forms', 'Monitor submission counts & status', 'Cannot override 70%+ blocks'],
            },
            {
              role: 'Student',
              items: ['Open forms via share link or code', 'Run real-time similarity checks', 'Revise drafts & track review status'],
            },
          ].map((col) => (
            <div key={col.role} className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-ink-900">
                <ShieldCheck className="h-4 w-4 text-brand-700" />
                {col.role}
              </div>
              <ul className="space-y-1.5 text-xs text-ink-600">
                {col.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
