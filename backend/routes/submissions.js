import mongoose from 'mongoose';
import { Router } from 'express';
import { Form } from '../models/Form.js';
import { Submission } from '../models/Submission.js';
import { requireAuth, canManageForm, isProfessorForForm } from '../middleware/auth.js';
import { evaluateSimilarityAgainstForm } from '../lib/similarity.js';
import { recomputeFormCounts } from './forms.js';

const router = Router();

// POST /api/submissions/check — Real-Time Semantic Similarity Check
router.post('/check', requireAuth, async (req, res) => {
  try {
    const formId = String(req.body?.formId || '').trim();
    const excludeSubmissionId = req.body?.excludeSubmissionId
      ? String(req.body.excludeSubmissionId).trim()
      : null;

    const candidateIdea = {
      projectTitle: String(req.body?.projectTitle || '').trim().slice(0, 200),
      problemStatement: String(req.body?.problemStatement || '').trim().slice(0, 3000),
      description: String(req.body?.description || '').trim().slice(0, 5000),
      techStack: String(req.body?.techStack || '').trim().slice(0, 500),
    };

    if (!mongoose.Types.ObjectId.isValid(formId)) {
      return res.status(400).json({ error: 'Valid formId is required.' });
    }
    if (!candidateIdea.projectTitle || !candidateIdea.problemStatement || !candidateIdea.description) {
      return res.status(400).json({
        error: 'Please fill in Project Title, Problem Statement, and Description before checking similarity.',
      });
    }

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ error: 'Form not found.' });

    const threshold = Number(form.similarityThreshold ?? 0.7);
    const result = await evaluateSimilarityAgainstForm({
      SubmissionModel: Submission,
      formId: form._id,
      candidateIdea,
      threshold,
      excludeSubmissionId,
    });

    // Privacy: Hide other students' email/contact info unless professor enables team name visibility
    const sanitizedMatches = result.matches.map((m) => ({
      id: m.id,
      projectTitle: m.projectTitle,
      snippet: m.snippet,
      techStack: m.techStack,
      similarityScore: m.similarityScore,
      percentage: m.percentage,
      overlapTerms: m.overlapTerms,
      teamName: form.revealMatchedContact ? m.teamName : undefined,
    }));

    return res.json({
      provider: result.provider,
      searchMode: result.searchMode,
      maxSimilarityScore: result.maxSimilarityScore,
      percentage: result.percentage,
      threshold,
      thresholdPercentage: result.thresholdPercentage,
      isFlagged: result.isFlagged,
      level: result.level,
      isFirstSubmission: result.isFirstSubmission,
      matches: sanitizedMatches,
    });
  } catch (err) {
    console.error('POST /api/submissions/check error:', err);
    return res.status(500).json({ error: 'Semantic similarity check failed.' });
  }
});

// GET /api/submissions/mine — Authenticated student's own submissions
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const docs = await Submission.find({ studentId: req.user._id }).sort({ updatedAt: -1 });
    return res.json({ submissions: docs.map((d) => d.toJSON()) });
  } catch (err) {
    console.error('GET /api/submissions/mine error:', err);
    return res.status(500).json({ error: 'Failed to load your submissions.' });
  }
});

// POST /api/submissions — Submit or resubmit a project idea (always re-verifies similarity server-side)
router.post('/', requireAuth, async (req, res) => {
  try {
    const formId = String(req.body?.formId || '').trim();
    const editSubmissionId = req.body?.submissionId ? String(req.body.submissionId).trim() : null;
    const teamName = String(req.body?.teamName || '').trim().slice(0, 120);
    const projectTitle = String(req.body?.projectTitle || '').trim().slice(0, 200);
    const problemStatement = String(req.body?.problemStatement || '').trim().slice(0, 3000);
    const description = String(req.body?.description || '').trim().slice(0, 5000);
    const techStack = String(req.body?.techStack || '').trim().slice(0, 500);
    const justificationNote = String(req.body?.justificationNote || '').trim().slice(0, 2000);
    const requestApproval = Boolean(req.body?.requestApproval);
    const rawAnswers = req.body?.customAnswers && typeof req.body.customAnswers === 'object' ? req.body.customAnswers : {};

    if (!mongoose.Types.ObjectId.isValid(formId)) {
      return res.status(400).json({ error: 'Valid formId is required.' });
    }
    if (!teamName || !projectTitle || !problemStatement || !description || !techStack) {
      return res.status(400).json({ error: 'Please complete all required project fields.' });
    }

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ error: 'Submission form not found.' });
    if (!form.isActive) {
      return res.status(400).json({ error: 'This submission form is currently closed.' });
    }
    if (form.deadline) {
      const deadlineEnd = new Date(`${form.deadline}T23:59:59.999Z`);
      if (!Number.isNaN(deadlineEnd.getTime()) && deadlineEnd.getTime() < Date.now()) {
        return res.status(400).json({ error: 'The deadline for this submission form has passed.' });
      }
    }

    // Validate required custom fields
    const customAnswers = {};
    for (const field of form.customFields || []) {
      const val = String(rawAnswers[field.id] ?? '').trim().slice(0, 2000);
      if (field.isRequired && !val) {
        return res.status(400).json({ error: `Required custom field missing: "${field.label}".` });
      }
      if (val) customAnswers[field.id] = val;
    }

    let existingDoc = null;
    if (editSubmissionId) {
      if (!mongoose.Types.ObjectId.isValid(editSubmissionId)) {
        return res.status(400).json({ error: 'Invalid submission ID.' });
      }
      existingDoc = await Submission.findById(editSubmissionId);
      if (!existingDoc) return res.status(404).json({ error: 'Submission to edit was not found.' });
      if (existingDoc.studentId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'You can only edit your own submissions.' });
      }
      if (existingDoc.formId.toString() !== form._id.toString()) {
        return res.status(400).json({ error: 'Cannot move a submission to a different form.' });
      }
    }

    const threshold = Number(form.similarityThreshold ?? 0.7);
    const simResult = await evaluateSimilarityAgainstForm({
      SubmissionModel: Submission,
      formId: form._id,
      candidateIdea: { projectTitle, problemStatement, description, techStack },
      threshold,
      excludeSubmissionId: editSubmissionId,
    });

    if (simResult.isFlagged && !requestApproval) {
      return res.status(409).json({
        error: `Similarity score (${simResult.percentage}%) meets or exceeds the ${Math.round(threshold * 100)}% threshold. Please revise your idea or click "Request Professor Approval".`,
        similarity: {
          maxSimilarityScore: simResult.maxSimilarityScore,
          percentage: simResult.percentage,
          threshold,
          thresholdPercentage: simResult.thresholdPercentage,
          isFlagged: true,
          searchMode: simResult.searchMode,
          matches: simResult.matches.map((m) => ({
            id: m.id,
            projectTitle: m.projectTitle,
            snippet: m.snippet,
            techStack: m.techStack,
            similarityScore: m.similarityScore,
            percentage: m.percentage,
            overlapTerms: m.overlapTerms,
            teamName: form.revealMatchedContact ? m.teamName : undefined,
          })),
        },
      });
    }

    const status = simResult.isFlagged ? 'PENDING_APPROVAL' : 'APPROVED';
    const fields = {
      formId: form._id,
      formTitle: form.title,
      courseCode: form.courseCode,
      shareCode: form.shareCode,
      formCreatorId: form.creatorId,
      studentId: req.user._id,
      studentName: req.user.name,
      studentEmail: req.user.email,
      teamName,
      projectTitle,
      problemStatement,
      description,
      techStack,
      customAnswers,
      embedding: simResult.embedding,
      embeddingProvider: simResult.provider,
      maxSimilarityScore: simResult.maxSimilarityScore,
      matchedSubmissionId: simResult.matchedSubmissionId ? new mongoose.Types.ObjectId(simResult.matchedSubmissionId) : null,
      matchedProjectTitle: simResult.matchedProjectTitle || '',
      matchedOverlapTerms: simResult.matchedOverlapTerms || [],
      justificationNote: simResult.isFlagged ? justificationNote : '',
      status,
      professorFeedback: '',
      reviewedBy: '',
      reviewedAt: null,
    };

    let saved;
    if (existingDoc) {
      Object.assign(existingDoc, fields);
      saved = await existingDoc.save();
    } else {
      saved = await Submission.create(fields);
    }

    await recomputeFormCounts(form._id);

    return res.status(existingDoc ? 200 : 201).json({
      submission: saved.toJSON(),
      similarity: {
        percentage: simResult.percentage,
        level: simResult.level,
        isFlagged: simResult.isFlagged,
        provider: simResult.provider,
        searchMode: simResult.searchMode,
      },
    });
  } catch (err) {
    console.error('POST /api/submissions error:', err);
    return res.status(500).json({ error: 'Failed to save submission.' });
  }
});

// GET /api/submissions/:id — owning student or form manager
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid submission ID.' });
    }
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    const form = await Form.findById(submission.formId);
    const isOwner = submission.studentId.toString() === req.user._id.toString();
    if (!isOwner && !canManageForm(form, req.user)) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const json = submission.toJSON();
    if (!isOwner && !(form && isProfessorForForm(form, req.user))) {
      delete json.studentEmail;
    }
    return res.json({ submission: json });
  } catch (err) {
    console.error('GET /api/submissions/:id error:', err);
    return res.status(500).json({ error: 'Failed to load submission.' });
  }
});

// POST /api/submissions/:id/review — PROFESSOR-only Approve / Reject (CRs and Students blocked with 403)
router.post('/:id/review', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid submission ID.' });
    }
    const decision = String(req.body?.decision || '').trim().toUpperCase();
    const feedback = String(req.body?.feedback || '').trim().slice(0, 2000);

    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      return res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
    }

    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    const form = await Form.findById(submission.formId);
    if (!form) return res.status(404).json({ error: 'Parent form not found.' });

    if (!isProfessorForForm(form, req.user)) {
      return res.status(403).json({
        error:
          'Only an assigned Professor can approve or reject flagged submissions. Class Representatives and Students cannot override the similarity block.',
      });
    }

    submission.status = decision;
    submission.professorFeedback = feedback;
    submission.reviewedBy = req.user.name;
    submission.reviewedAt = new Date();
    await submission.save();

    const counts = await recomputeFormCounts(form._id);
    return res.json({ submission: submission.toJSON(), counts });
  } catch (err) {
    console.error('POST /api/submissions/:id/review error:', err);
    return res.status(500).json({ error: 'Failed to submit review decision.' });
  }
});

export default router;
