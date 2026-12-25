import mongoose from 'mongoose';

const customFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, maxlength: 64 },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    fieldType: { type: String, enum: ['text', 'textarea', 'select'], default: 'text' },
    isRequired: { type: Boolean, default: false },
    options: { type: [String], default: [] },
    orderIndex: { type: Number, default: 0 },
  },
  { _id: false }
);

const formSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    courseCode: { type: String, required: true, uppercase: true, trim: true, maxlength: 32 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    creatorName: { type: String, required: true, trim: true, maxlength: 120 },
    creatorRole: { type: String, enum: ['PROFESSOR', 'CR'], required: true },
    professorIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [], index: true },
    professorEmail: { type: String, default: '', lowercase: true, trim: true, maxlength: 200, index: true },
    shareCode: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 24 },
    similarityThreshold: { type: Number, default: 0.7, min: 0.3, max: 0.95 },
    deadline: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    revealMatchedContact: { type: Boolean, default: false },
    customFields: { type: [customFieldSchema], default: [] },
    submissionCount: { type: Number, default: 0 },
    pendingCount: { type: Number, default: 0 },
    approvedCount: { type: Number, default: 0 },
    rejectedCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        if (ret.creatorId) ret.creatorId = ret.creatorId.toString();
        if (Array.isArray(ret.professorIds)) {
          ret.professorIds = ret.professorIds.map((p) => p.toString());
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Form = mongoose.model('Form', formSchema);
