// Nigerian states (36 + FCT) for registration/guardian forms.
export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu',
  'FCT - Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
  'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo',
  'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

export const CLASS_LEVELS = [
  'Nursery 1', 'Nursery 2', 'Kindergarten 1', 'Kindergarten 2',
  'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6',
  'JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3',
];

// 20/20/60 grading: First CA (20), Second CA (20), Exam (60).
export interface GradeBreakdown {
  firstCa: number; // /20
  secondCa: number; // /20
  exam: number; // /60
}
export const gradeTotal = (g: GradeBreakdown) => (g?.firstCa || 0) + (g?.secondCa || 0) + (g?.exam || 0);

// Nigerian letter-grade scale A1 – F9.
export function nigerianGrade(total: number): { letter: string; remark: string } {
  if (total >= 75) return { letter: 'A1', remark: 'Excellent' };
  if (total >= 70) return { letter: 'B2', remark: 'Very Good' };
  if (total >= 65) return { letter: 'B3', remark: 'Good' };
  if (total >= 60) return { letter: 'C4', remark: 'Credit' };
  if (total >= 55) return { letter: 'C5', remark: 'Credit' };
  if (total >= 50) return { letter: 'C6', remark: 'Credit' };
  if (total >= 45) return { letter: 'D7', remark: 'Pass' };
  if (total >= 40) return { letter: 'E8', remark: 'Pass' };
  return { letter: 'F9', remark: 'Fail' };
}

export const psychomotorTraits = [
  { key: 'punctuality', label: 'Punctuality' },
  { key: 'neatness', label: 'Neatness' },
  { key: 'politeness', label: 'Politeness' },
  { key: 'honesty', label: 'Honesty' },
  { key: 'attentiveness', label: 'Attentiveness' },
  { key: 'relationshipWithPeers', label: 'Relationship with peers' },
  { key: 'handwriting', label: 'Handwriting' },
  { key: 'sportsAndGames', label: 'Sports & games' },
  { key: 'craftAndCreativity', label: 'Craft & creativity' },
  { key: 'leadership', label: 'Leadership' },
];
