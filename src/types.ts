// Central shared types for School Manager.

export type Role = 'SUPER_ADMIN' | 'DIRECTOR' | 'TEACHER' | 'STUDENT' | 'PARENT' | 'PARTNER';

export type UserStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED';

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
}

export interface School {
  id: string;
  name: string;
  code: string;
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
  logoUrl?: string;   // base64 data URL of the school logo
  studentCount?: number;   // currently enrolled students
  paidCapacity?: number;   // students paid for (hard cap)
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
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
  createdAt?: string;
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
