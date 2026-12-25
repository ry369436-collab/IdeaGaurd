import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Router } from 'express';
import { Form } from '../models/Form.js';
import { Submission } from '../models/Submission.js';
import { requireAuth, requireRole, optionalAuth, canManageForm, isProfessorForForm } from '../middleware/auth.js';

const router = Router();

export function generateShareCode(courseCode = '') {
  const prefix = (courseCode || 'IG').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'IG';
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${rand}`;
}

export async function recomputeFormCounts(formId) {
  const objectId = new mongoose.Types.ObjectId(formId);
  const rows = await Submission.aggregate([
    { $match: { formId: objectId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  let submissionCount = 0;
  let pendingCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;

  for (const r of rows) {
    submissionCount += r.count;
    if (r._id === 'PENDING_APPROVAL') pendingCount = r.count;
    else if (r._id === 'APPROVED') approvedCount = r.count;
    else if (r._id === 'REJECTED') rejectedCount = r.count;
  }

  await Form.findByIdAndUpdate(formId, {
    submissionCount,
    pendingCount,
    approvedCount,
    rejectedCount,
  });

  return { submissionCount, pendingCount, approvedCount, rejectedCount };
}

function sanitizeCustomFields(rawFields) {
  if (!Array.isArray(rawFields)) return [];
  const allowedTypes = new Set(['text', 'textarea', 'select']);
  return rawFields.slice(0, 20).map((f, idx) => {
    const fieldType = allowedTypes.has(f?.fieldType) ? f.fieldType : 'text';
    const options =
      fieldType === 'select' && Array.isArray(f?.options)
        ? f.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 20)
        : [];
    return {
      id: String(f?.id || `field_${idx + 1}_${crypto.randomBytes(2).toString('hex')}`).slice(0, 64),
      label: String(f?.label || `Question ${idx + 1}`).trim().slice(0, 120),
      fieldType,
      isRequired: Boolean(f?.isRequired),
      options,
      orderIndex: idx,
    };
  });
}

// GET /api/forms — list forms created by caller or assigned to caller (if PROFESSOR)
router.get('/', requireAuth, async (req, res) => {
  try {
    const orFilters = [
      { creatorId: req.user._id },
      { professorIds: req.user._id },
    ];
    if (req.user.role === 'PROFESSOR' && req.user.email) {
      orFilters.push({ professorEmail: req.user.email.toLowerCase() });
    }
    const forms = await Form.find({ $or: orFilters }).sort({ createdAt: -1 });
    return res.json({ forms: forms.map((f) => f.toJSON()) });
  } catch (err) {
    console.error('GET /api/forms error:', err);
    return res.status(500).json({ error: 'Failed to load forms.' });
  }
});

// GET /api/forms/code/:shareCode — public student-safe lookup by share code
router.get('/code/:shareCode', optionalAuth, async (req, res) => {
  try {
    const code = String(req.params.shareCode || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Share code is required.' });

    const form = await Form.findOne({ shareCode: code });
    if (!form) {
      return res.status(404).json({ error: `No submission form found with code "${code}".` });
    }

    return res.json({
      form: {
        id: form._id.toString(),
        title: form.title,
        courseCode: form.courseCode,
        description: form.description,
        creatorName: form.creatorName,
        shareCode: form.shareCode,
        similarityThreshold: form.similarityThreshold,
        deadline: form.deadline,
        isActive: form.isActive,
        revealMatchedContact: form.revealMatchedContact,
        customFields: form.customFields || [],
        submissionCount: form.submissionCount || 0,
      },
    });
  } catch (err) {
    console.error('GET /api/forms/code/:shareCode error:', err);
    return res.status(500).json({ error: 'Failed to look up form.' });
  }
});

// GET /api/forms/:id — creator or assigned professor
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid form ID.' });
    }
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ error: 'Form not found.' });
    if (!canManageForm(form, req.user)) {
      return res.status(403).json({ error: 'You do not have permission to manage this form.' });
    }
    return res.json({ form: form.toJSON() });
  } catch (err) {
    console.error('GET /api/forms/:id error:', err);
    return res.status(500).json({ error: 'Failed to load form.' });
  }
});

// POST /api/forms — PROFESSOR or CR only
router.post('/', requireAuth, requireRole('PROFESSOR', 'CR'), async (req, res) => {
  try {
    const role = req.user.role;
    const title = String(req.body?.title || '').trim().slice(0, 160);
    const courseCode = String(req.body?.courseCode || '').trim().toUpperCase().slice(0, 32);
    const description = String(req.body?.description || '').trim().slice(0, 2000);
    const deadline = String(req.body?.deadline || '').trim();
    const professorEmail = String(req.body?.professorEmail || '').trim().toLowerCase().slice(0, 200);

    if (!title || !courseCode) {
      return res.status(400).json({ error: 'Form title and course code are required.' });
    }

    if (role === 'CR' && professorEmail && professorEmail === req.user.email.toLowerCase()) {
      return res.status(400).json({
        error: 'Class Representatives cannot assign their own email as the reviewing Professor.',
      });
    }

    const rawThreshold = Number(req.body?.similarityThreshold ?? 0.7);
    const similarityThreshold =
      role === 'PROFESSOR'
        ? Math.max(0.3, Math.min(0.95, Number.isFinite(rawThreshold) ? rawThreshold : 0.7))
        : 0.7; // CRs are locked to default 70% threshold

    const revealMatchedContact = role === 'PROFESSOR' ? Boolean(req.body?.revealMatchedContact) : false;
    const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;
    const customFields = sanitizeCustomFields(req.body?.customFields);

    let shareCode = generateShareCode(courseCode);
    for (let i = 0; i < 5; i++) {
      const exists = await Form.exists({ shareCode });
      if (!exists) break;
      shareCode = generateShareCode(courseCode);
    }

    const form = await Form.create({
      title,
      courseCode,
      description,
      creatorId: req.user._id,
      creatorName: req.user.name,
      creatorRole: role,
      professorIds: role === 'PROFESSOR' ? [req.user._id] : [],
      professorEmail: role === 'CR' ? professorEmail : req.user.email.toLowerCase(),
      shareCode,
      similarityThreshold,
      deadline,
      isActive,
      revealMatchedContact,
      customFields,
    });

    return res.status(201).json({ form: form.toJSON() });
  } catch (err) {
    console.error('POST /api/forms error:', err);
    return res.status(500).json({ error: 'Failed to create form.' });
  }
});

// PUT /api/forms/:id — creator or assigned professor (threshold, privacy & professorEmail locked to PROFESSOR)
router.put('/:id', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid form ID.' });
    }
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ error: 'Form not found.' });
    if (!canManageForm(form, req.user)) {
      return res.status(403).json({ error: 'You do not have permission to edit this form.' });
    }

    const isProf = isProfessorForForm(form, req.user);

    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim().slice(0, 160);
      if (!title) return res.status(400).json({ error: 'Title cannot be empty.' });
      form.title = title;
    }
    if (req.body?.courseCode !== undefined) {
      const cc = String(req.body.courseCode).trim().toUpperCase().slice(0, 32);
      if (!cc) return res.status(400).json({ error: 'Course code cannot be empty.' });
      form.courseCode = cc;
    }
    if (req.body?.description !== undefined) form.description = String(req.body.description).trim().slice(0, 2000);
    if (req.body?.deadline !== undefined) form.deadline = String(req.body.deadline).trim();
    if (req.body?.isActive !== undefined) form.isActive = Boolean(req.body.isActive);
    if (req.body?.customFields !== undefined) form.customFields = sanitizeCustomFields(req.body.customFields);

    if (isProf) {
      if (req.body?.similarityThreshold !== undefined) {
        const val = Number(req.body.similarityThreshold);
        if (Number.isFinite(val)) {
          form.similarityThreshold = Math.max(0.3, Math.min(0.95, val));
        }
      }
      if (req.body?.revealMatchedContact !== undefined) {
        form.revealMatchedContact = Boolean(req.body.revealMatchedContact);
      }
      if (req.body?.professorEmail !== undefined) {
        form.professorEmail = String(req.body.professorEmail).trim().toLowerCase().slice(0, 200);
      }
    }

    await form.save();
    return res.json({ form: form.toJSON() });
  } catch (err) {
    console.error('PUT /api/forms/:id error:', err);
    return res.status(500).json({ error: 'Failed to update form.' });
  }
});

// GET /api/forms/:id/submissions — Review queue for Professors and CRs
router.get('/:id/submissions', requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid form ID.' });
    }
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ error: 'Form not found.' });
    if (!canManageForm(form, req.user)) {
      return res.status(403).json({ error: 'You do not have permission to view submissions for this form.' });
    }

    const canReview = isProfessorForForm(form, req.user);
    const docs = await Submission.find({ formId: form._id }).sort({ createdAt: -1 });
    const list = docs.map((d) => {
      const json = d.toJSON();
      if (!canReview) delete json.studentEmail;
      return json;
    });

    const byId = new Map(list.map((s) => [s.id, s]));
    const enriched = list
      .map((s) => {
        const matched = s.matchedSubmissionId ? byId.get(s.matchedSubmissionId) : null;
        return {
          ...s,
          matchedSubmission: matched
            ? {
                id: matched.id,
                projectTitle: matched.projectTitle,
                teamName: matched.teamName,
                studentName: matched.studentName,
                studentEmail: canReview ? matched.studentEmail : undefined,
                problemStatement: matched.problemStatement,
                description: matched.description,
                techStack: matched.techStack,
                status: matched.status,
                createdAt: matched.createdAt,
              }
            : null,
        };
      })
      .sort((a, b) => {
        if (a.status === 'PENDING_APPROVAL' && b.status !== 'PENDING_APPROVAL') return -1;
        if (b.status === 'PENDING_APPROVAL' && a.status !== 'PENDING_APPROVAL') return 1;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });

    return res.json({ form: form.toJSON(), submissions: enriched, canReview });
  } catch (err) {
    console.error('GET /api/forms/:id/submissions error:', err);
    return res.status(500).json({ error: 'Failed to load review queue.' });
  }
});

export default router;
