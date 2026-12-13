// Central shared types for Palmschool.

export type Role =
  | 'SUPER_ADMIN'
  | 'ASSISTANT'
  | 'DIRECTOR'
  | 'ADMIN_OFFICER'
  | 'EXAM_OFFICER'
  | 'TEACHER'
  | 'FORM_MASTER'
  | 'PARENT'
  | 'PARTNER';

export type UserStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'TERMINATED';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  schoolId?: string;
  status: UserStatus;
  referredBy?: string;      // partner referral code used at signup
  schoolName?: string;
  schoolCode?: string;
  // partner fields
  referralCode?: string;
  commissionRate?: number;
  bankDetails?: { accountName?: string; accountNumber?: string; bankName?: string };
  earnings?: { pending: number; totalEarned: number; paidOut: number };
  // staff fields
  allocatedPositions?: string[];
  assignedFormClassId?: string;
  assignedClassName?: string;
  assignedSubjects?: { subject: string; classId: string }[];
  // profile / admin fields
  title?: string;
  courseOfStudy?: string;
  bio?: string;
  profilePicture?: string; // base64 data URL of the user's photo
  createdAt?: string;
  tempPassword?: boolean;   // signed in with a temporary password; must reset via email
}

export interface AcademicTermConfig {
  currentSession?: string;        // e.g. "2025/2026"
  currentTerm?: string;           // First / Second / Third
  termStartDate?: string;
  termEndDate?: string;
  nextTermResumptionDate?: string;
  midTermBreakStart?: string;
  midTermBreakEnd?: string;
  workingDaysInTerm?: number;
  holidays?: { name: string; date: string }[];
}

export interface FeeStructure {
  classLevel?: string;
  tuitionFee?: number;
  developmentLevy?: number;
  examMaterialsFee?: number;
  ictFee?: number;
  totalTermFee?: number;
}

export interface School {
  id: string;
  name: string;
  code: string;
  country?: string;
  motto?: string;
  state?: string;
  lga?: string;
  address?: string;
  schoolType?: string;
  directorId: string;
  directorName: string;
  directorEmail: string;
  status: UserStatus;
  inviteToken: string;
  specialInviteToken?: string;
  logoUrl?: string;   // base64 data URL of the school logo
  studentCount?: number;   // currently enrolled students
  paidCapacity?: number;   // students paid for (hard cap)
  subscriptionPlan?: string;
  termConfig?: AcademicTermConfig;
  feeStructures?: FeeStructure[];
  adSenseEnabled?: boolean;
  createdAt?: string;
}

export interface Subscription {
  id: string;
  schoolId: string;
  studentId?: string;
  term: string;
  session: string;
  studentCount: number;
  pricePerHead: number;
  amountDue: number;
  amountPaid: number;
  status: 'PENDING' | 'PAID' | 'APPROVED';
  approvedBy?: string;
  paidAt?: string;
  createdAt?: string;
}

export interface Student {
  id: string;
  schoolId: string;
  fullName: string;
  className: string;
  admissionNumber?: string;
  gender?: string;
  dob?: string;
  stateOfOrigin?: string;
  lgaOfOrigin?: string;
  // parent / guardian
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
  fatherName?: string;
  motherName?: string;
  primaryGuardianName?: string;
  guardianRelationship?: string;
  guardianPhone?: string;
  guardianWhatsapp?: string;
  guardianEmail?: string;
  guardianOccupation?: string;
  homeAddress?: string;
  passportPhoto?: string;   // base64 data URL
  status?: 'Active' | 'Graduated' | 'Withdrawn' | 'Suspended';
  enrollmentDate?: string;
  createdAt?: string;
}

export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  code?: string;
  category?: string; // GENERAL | KINDERGARTEN | PRIMARY | JUNIOR_SEC | SENIOR_SEC
}

export interface StudentFeeRecord {
  id: string;
  schoolId: string;
  studentId: string;
  session: string;
  term: string;
  totalFeeDue: number;
  totalAmountPaid: number;
  balanceRemaining: number;
  status: 'FULLY_PAID' | 'PART_PAYMENT' | 'UNPAID';
  payments?: { amount: number; date: string; method: string; receiptNumber?: string; receivedBy?: string }[];
}

export interface PaymentEvidence {
  id: string;
  schoolId: string;
  studentId: string;
  studentName?: string;
  admissionNumber?: string;
  className?: string;
  parentName?: string;
  parentEmail?: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  bankName?: string;
  senderAccountName?: string;
  transactionReference?: string;
  notes?: string;
  receiptFileUrl?: string;
  status: 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  submittedAt?: string;
}

export interface PsychomotorRating {
  punctuality?: number;
  neatness?: number;
  politeness?: number;
  honesty?: number;
  attentiveness?: number;
  relationshipWithPeers?: number;
  handwriting?: number;
  sportsAndGames?: number;
  craftAndCreativity?: number;
  leadership?: number;
}

export interface Commission {
  id: string;
  partnerId: string;
  schoolId: string;
  subscriptionId: string;
  subscriptionAmount: number;
  rate: number;
  commissionAmount: number;
  status: 'PENDING' | 'PAID';
  payout?: { method: 'BANK_TRANSFER'; paidAt: string; paidBy: string; reference?: string };
  createdAt?: string;
}
