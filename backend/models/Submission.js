import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    formId: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', required: true, index: true },
    formTitle: { type: String, default: '' },
    courseCode: { type: String, default: '' },
    shareCode: { type: String, default: '' },
    formCreatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentName: { type: String, required: true, trim: true, maxlength: 120 },
    studentEmail: { type: String, default: '', lowercase: true, trim: true, maxlength: 200 },
    teamName: { type: String, required: true, trim: true, maxlength: 120 },
    projectTitle: { type: String, required: true, trim: true, maxlength: 200 },
    problemStatement: { type: String, required: true, trim: true, maxlength: 3000 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    techStack: { type: String, required: true, trim: true, maxlength: 500 },
    customAnswers: { type: Map, of: String, default: {} },
    embedding: { type: [Number], default: [] },
    embeddingProvider: { type: String, default: 'local-tfidf-concept', maxlength: 60 },
    maxSimilarityScore: { type: Number, default: 0, min: 0, max: 1 },
    matchedSubmissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', default: null },
    matchedProjectTitle: { type: String, default: '' },
    matchedOverlapTerms: { type: [String], default: [] },
    justificationNote: { type: String, default: '', maxlength: 2000 },
    status: {
      type: String,
      enum: ['APPROVED', 'PENDING_APPROVAL', 'REJECTED'],
      default: 'APPROVED',
      index: true,
    },
    professorFeedback: { type: String, default: '', maxlength: 2000 },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        if (ret.formId) ret.formId = ret.formId.toString();
        if (ret.formCreatorId) ret.formCreatorId = ret.formCreatorId.toString();
        if (ret.studentId) ret.studentId = ret.studentId.toString();
        ret.matchedSubmissionId = ret.matchedSubmissionId ? ret.matchedSubmissionId.toString() : '';
        if (ret.customAnswers instanceof Map) {
          ret.customAnswers = Object.fromEntries(ret.customAnswers.entries());
        }
        delete ret._id;
        delete ret.__v;
        delete ret.embedding; // Never expose raw embeddings in standard API responses
        return ret;
      },
    },
  }
);

submissionSchema.index({ formId: 1, status: 1 });

export const Submission = mongoose.model('Submission', submissionSchema);
