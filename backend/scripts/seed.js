/**
 * MongoDB Seed Script for IdeaGuard
 *
 * Usage:
 *   cd backend && npm run seed
 *
 * Seeds:
 *   - 1 Professor (professor@campus.edu / Password123!)
 *   - 1 CR        (cr@campus.edu / Password123!)
 *   - 2 Students  (ananya@campus.edu & kabir@campus.edu / Password123!)
 *   - 1 Active Form (shareCode: CS401-IG)
 *   - 3 Sample Submissions (2 APPROVED, 1 PENDING_APPROVAL flagged >= 70% conflict)
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Form } from '../models/Form.js';
import { Submission } from '../models/Submission.js';
import { evaluateSimilarityAgainstForm } from '../lib/similarity.js';
import { recomputeFormCounts } from '../routes/forms.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ideaguard';
const DEMO_PASSWORD = 'Password123!';

async function upsertUser({ name, email, role, rollNumber }) {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  return User.create({ name, email, passwordHash, role, rollNumber });
}

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB for seeding...');

  const professor = await upsertUser({
    name: 'Dr. Meera Nair',
    email: 'professor@campus.edu',
    role: 'PROFESSOR',
    rollNumber: 'FAC-101',
  });
  const cr = await upsertUser({
    name: 'Vikram Deshmukh',
    email: 'cr@campus.edu',
    role: 'CR',
    rollNumber: 'CS22B001',
  });
  const student1 = await upsertUser({
    name: 'Ananya Verma',
    email: 'ananya@campus.edu',
    role: 'STUDENT',
    rollNumber: 'CS22B014',
  });
  const student2 = await upsertUser({
    name: 'Kabir Mehta',
    email: 'kabir@campus.edu',
    role: 'STUDENT',
    rollNumber: 'CS22B029',
  });

  let form = await Form.findOne({ shareCode: 'CS401-IG' });
  if (form) {
    console.log(`Sample form CS401-IG already exists (id: ${form._id}). Skipping duplicate seed.`);
    await mongoose.disconnect();
    return;
  }

  form = await Form.create({
    title: 'CS401 Capstone Project Proposals',
    courseCode: 'CS401',
    description:
      'Submit your final-year capstone project proposal. Proposals scoring >= 70% semantic similarity against earlier submissions require Professor review.',
    creatorId: professor._id,
    creatorName: professor.name,
    creatorRole: 'PROFESSOR',
    professorIds: [professor._id],
    professorEmail: professor.email,
    shareCode: 'CS401-IG',
    similarityThreshold: 0.7,
    deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    isActive: true,
    revealMatchedContact: false,
    customFields: [
      {
        id: 'field_domain',
        label: 'Primary Research Track',
        fieldType: 'select',
        isRequired: true,
        options: ['AI & Computer Vision', 'Systems & Security', 'HealthTech', 'IoT & Sustainability'],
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

  // 1. Approved proposal #1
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
    shareCode: form.shareCode,
    formCreatorId: professor._id,
    studentId: student1._id,
    studentName: student1.name,
    studentEmail: student1.email,
    teamName: 'Team VisionPulse',
    ...idea1,
    customAnswers: { field_domain: 'AI & Computer Vision', field_dataset: 'LFW + Classroom opt-in photos' },
    embedding: r1.embedding,
    embeddingProvider: r1.provider,
    maxSimilarityScore: 0,
    status: 'APPROVED',
  });

  // 2. Approved distinct proposal #2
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
    shareCode: form.shareCode,
    formCreatorId: professor._id,
    studentId: cr._id,
    studentName: 'Rohan Kulkarni',
    studentEmail: 'rohan.kulkarni@campus.edu',
    teamName: 'Team HydroMesh',
    ...idea2,
    customAnswers: { field_domain: 'IoT & Sustainability', field_dataset: 'ESP32 + JSNSR04T ultrasonic sensors' },
    embedding: r2.embedding,
    embeddingProvider: r2.provider,
    maxSimilarityScore: r2.maxSimilarityScore,
    matchedSubmissionId: r2.matchedSubmissionId || null,
    matchedProjectTitle: r2.matchedProjectTitle || '',
    matchedOverlapTerms: r2.matchedOverlapTerms || [],
    status: 'APPROVED',
  });

  // 3. Flagged conflict (>= 70% similarity with Team VisionPulse)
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
    shareCode: form.shareCode,
    formCreatorId: professor._id,
    studentId: student2._id,
    studentName: student2.name,
    studentEmail: student2.email,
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
      'Uses on-device edge anti-spoofing liveness detection on Jetson Nano so raw student images never leave the classroom network.',
    status: 'PENDING_APPROVAL',
  });

  const counts = await recomputeFormCounts(form._id);
  console.log('Seed completed!');
  console.log('Form share code:', form.shareCode, '| Counts:', counts);
  console.log('Demo accounts (all use password "Password123!"):');
  console.log('  Professor:', professor.email);
  console.log('  CR:       ', cr.email);
  console.log('  Student 1:', student1.email);
  console.log('  Student 2:', student2.email);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
