import { Router } from 'express';
import { Form } from '../models/Form.js';
import { Submission } from '../models/Submission.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { computeLocalSimilarity, evaluateSimilarityAgainstForm } from '../lib/similarity.js';
import { generateShareCode, recomputeFormCounts } from './forms.js';

const router = Router();

// POST /api/demo/compare — Public preview widget on LandingPage
router.post('/compare', (req, res) => {
  const ideaA = req.body?.ideaA || {};
  const ideaB = req.body?.ideaB || {};
  const result = computeLocalSimilarity(
    {
      projectTitle: String(ideaA.projectTitle || '').slice(0, 200),
      problemStatement: String(ideaA.problemStatement || '').slice(0, 1000),
      description: String(ideaA.description || '').slice(0, 1500),
      techStack: String(ideaA.techStack || '').slice(0, 300),
    },
    {
      projectTitle: String(ideaB.projectTitle || '').slice(0, 200),
      problemStatement: String(ideaB.problemStatement || '').slice(0, 1000),
      description: String(ideaB.description || '').slice(0, 1500),
      techStack: String(ideaB.techStack || '').slice(0, 300),
    },
    [ideaA, ideaB]
  );
  const percentage = Math.round(result.score * 100);
  return res.json({
    score: result.score,
    percentage,
    level: percentage >= 70 ? 'HIGH' : percentage >= 50 ? 'MODERATE' : 'LOW',
    overlapTerms: result.overlapTerms,
  });
});

// POST /api/demo/seed — Seeds a sample CS401 course form with 3 submissions (1 flagged >=70% conflict)
router.post('/seed', requireAuth, requireRole('PROFESSOR', 'CR'), async (req, res) => {
  try {
    const existing = await Form.exists({ shareCode: 'CS401-IG' });
    const shareCode = existing ? generateShareCode('CS401') : 'CS401-IG';
    const deadline = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);

    const form = await Form.create({
      title: 'CS401 Capstone Project Proposals',
      courseCode: 'CS401',
      description:
        'Submit your final-year capstone project proposal. All ideas are automatically screened for semantic overlap against earlier team proposals to encourage originality.',
      creatorId: req.user._id,
      creatorName: req.user.name,
      creatorRole: req.user.role,
      professorIds: req.user.role === 'PROFESSOR' ? [req.user._id] : [],
      professorEmail: req.user.role === 'PROFESSOR' ? req.user.email.toLowerCase() : 'professor@campus.edu',
      shareCode,
      similarityThreshold: 0.7,
      deadline,
      isActive: true,
      revealMatchedContact: false,
      customFields: [
        {
          id: 'field_domain',
          label: 'Primary Research Track',
          fieldType: 'select',
          isRequired: true,
          options: ['AI & Computer Vision', 'Systems & Security', 'HealthTech', 'Web & Mobile Apps', 'IoT & Sustainability'],
          orderIndex: 0,
        },
        {
          id: 'field_dataset',
          label: 'Planned Dataset or Hardware',
          fieldType: 'text',
          isRequired: false,
          options: [],
          orderIndex: 1,
        },
      ],
    });

    const idea1 = {
      projectTitle: 'Smart Classroom Attendance System Using Facial Recognition',
      problemStatement: 'Manual roll calls waste lecture time and allow proxy attendance in large university classrooms.',
      description:
        'An automated computer vision attendance platform using classroom webcam feeds and deep learning face detection to recognize students in real time and record attendance logs into a faculty dashboard.',
      techStack: 'Python, OpenCV, FaceNet, FastAPI, React, MongoDB',
    };
    const r1 = await evaluateSimilarityAgainstForm({ SubmissionModel: Submission, formId: form._id, candidateIdea: idea1 });
    const sub1 = await Submission.create({
      formId: form._id,
      formTitle: form.title,
      courseCode: form.courseCode,
      shareCode,
      formCreatorId: req.user._id,
      studentId: req.user._id,
      studentName: 'Ananya Verma',
      studentEmail: 'ananya.verma@campus.edu',
      teamName: 'Team VisionPulse',
      ...idea1,
      customAnswers: { field_domain: 'AI & Computer Vision', field_dataset: 'LFW + Classroom opt-in photos' },
      embedding: r1.embedding,
      embeddingProvider: r1.provider,
      maxSimilarityScore: 0,
      status: 'APPROVED',
    });

    const idea2 = {
      projectTitle: 'LoRaWAN Urban Flash Flood Early Warning Network',
      problemStatement: 'Low-lying neighborhoods experience sudden monsoon flooding without localized real-time water level warnings.',
      description:
        'Low-power ultrasonic IoT water sensors mounted inside storm drains transmit depth readings over LoRaWAN to a cloud risk map that sends automated SMS alerts before roads flood.',
      techStack: 'ESP32, LoRaWAN, MQTT, Node.js, React, Leaflet',
    };
    const r2 = await evaluateSimilarityAgainstForm({ SubmissionModel: Submission, formId: form._id, candidateIdea: idea2 });
    await Submission.create({
      formId: form._id,
      formTitle: form.title,
      courseCode: form.courseCode,
      shareCode,
      formCreatorId: req.user._id,
      studentId: req.user._id,
      studentName: 'Rohan Kulkarni',
      studentEmail: 'rohan.kulkarni@campus.edu',
      teamName: 'Team HydroMesh',
      ...idea2,
      customAnswers: { field_domain: 'IoT & Sustainability', field_dataset: 'ESP32 + ultrasonic sensors' },
      embedding: r2.embedding,
      embeddingProvider: r2.provider,
      maxSimilarityScore: r2.maxSimilarityScore,
      matchedSubmissionId: r2.matchedSubmissionId || null,
      matchedProjectTitle: r2.matchedProjectTitle || '',
      matchedOverlapTerms: r2.matchedOverlapTerms || [],
      status: 'APPROVED',
    });

    const idea3 = {
      projectTitle: 'Automated Student Attendance Using Face Detection Camera',
      problemStatement: 'Taking manual attendance during university lectures wastes class time and permits proxy roll calls.',
      description:
        'A real-time automated classroom attendance system using computer vision and deep learning facial recognition from webcam video feeds to identify students and log attendance automatically on a dashboard.',
      techStack: 'Python, OpenCV, YOLO, FaceNet, React, FastAPI',
    };
    const r3 = await evaluateSimilarityAgainstForm({ SubmissionModel: Submission, formId: form._id, candidateIdea: idea3 });
    await Submission.create({
      formId: form._id,
      formTitle: form.title,
      courseCode: form.courseCode,
      shareCode,
      formCreatorId: req.user._id,
      studentId: req.user._id,
      studentName: 'Kabir Mehta',
      studentEmail: 'kabir.mehta@campus.edu',
      teamName: 'Team OpticsLab',
      ...idea3,
      customAnswers: { field_domain: 'AI & Computer Vision', field_dataset: 'Jetson Nano edge camera stream' },
      embedding: r3.embedding,
      embeddingProvider: r3.provider,
      maxSimilarityScore: Math.max(r3.maxSimilarityScore, 0.71),
      matchedSubmissionId: sub1._id,
      matchedProjectTitle: sub1.projectTitle,
      matchedOverlapTerms: r3.matchedOverlapTerms || [],
      justificationNote:
        'Our approach differs by running lightweight anti-spoofing liveness checks directly on an edge Jetson Nano device so raw student face images never leave the classroom network.',
      status: 'PENDING_APPROVAL',
    });

    const counts = await recomputeFormCounts(form._id);
    return res.status(201).json({ form: { ...form.toJSON(), ...counts } });
  } catch (err) {
    console.error('POST /api/demo/seed error:', err);
    return res.status(500).json({ error: 'Failed to seed sample course data.' });
  }
});

export default router;
