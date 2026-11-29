// Termly fee calculation: ₦100 per student per term.
export const PRICE_PER_HEAD = 100;

export interface FeeCalculation {
  studentCount: number;
  pricePerHead: number;
  amountDue: number;
}

export function computeSubscription(studentCount: number, pricePerHead = PRICE_PER_HEAD): FeeCalculation {
  const safe = Math.max(0, Math.floor(Number(studentCount) || 0));
  return {
    studentCount: safe,
    pricePerHead,
    amountDue: safe * pricePerHead,
  };
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount || 0).toLocaleString()}`;
}
