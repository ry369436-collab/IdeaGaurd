export type UserRole = 'PROFESSOR' | 'CR' | 'STUDENT';

export type SubmissionStatus = 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  rollNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomField {
  id: string;
  label: string;
  fieldType: 'text' | 'textarea' | 'select';
  isRequired: boolean;
  options: string[];
  orderIndex: number;
}

export interface SubmissionForm {
  id: string;
  title: string;
  courseCode: string;
  description: string;
  creatorId: string;
  creatorName: string;
  creatorRole: 'PROFESSOR' | 'CR';
  professorIds?: string[];
  professorEmail?: string;
  shareCode: string;
  similarityThreshold: number;
  deadline: string;
  isActive: boolean;
  revealMatchedContact: boolean;
  customFields: CustomField[];
  submissionCount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SimilarityMatch {
  id: string;
  projectTitle: string;
  snippet: string;
  techStack: string;
  similarityScore: number;
  percentage: number;
  overlapTerms: string[];
  teamName?: string;
}

export interface SimilarityCheckResult {
  provider: string;
  searchMode?: string;
  maxSimilarityScore: number;
  percentage: number;
  threshold: number;
  thresholdPercentage: number;
  isFlagged: boolean;
  level: 'LOW' | 'MODERATE' | 'HIGH';
  isFirstSubmission?: boolean;
  matches: SimilarityMatch[];
}

export interface MatchedSubmissionDetail {
  id: string;
  projectTitle: string;
  teamName: string;
  studentName: string;
  studentEmail?: string;
  problemStatement: string;
  description: string;
  techStack: string;
  status: SubmissionStatus;
  createdAt?: string;
}

export interface Submission {
  id: string;
  formId: string;
  formTitle?: string;
  courseCode?: string;
  shareCode?: string;
  formCreatorId?: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  teamName: string;
  projectTitle: string;
  problemStatement: string;
  description: string;
  techStack: string;
  customAnswers?: Record<string, string>;
  embeddingProvider?: string;
  maxSimilarityScore: number;
  matchedSubmissionId?: string;
  matchedProjectTitle?: string;
  matchedOverlapTerms?: string[];
  matchedSubmission?: MatchedSubmissionDetail | null;
  justificationNote?: string;
  status: SubmissionStatus;
  professorFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}
