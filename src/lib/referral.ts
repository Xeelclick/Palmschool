// Reads the `?ref=CODE` referral param from the URL (used at signup).
export function getReferralCode(): string | null {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  return ref && ref.trim() ? ref.trim().toUpperCase() : null;
}
