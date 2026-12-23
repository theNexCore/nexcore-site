/**
 * Commission, for as long as the client pays (Jim, December 22, 2026). The assigned staff
 * member gets 30% of what's collected. If a referral partner sent the client, the partner
 * gets 20% and the staff member 10%. Whole cents, and the parts never add up to more than 30%.
 */
export function split(cents: number, partner: boolean): { staff: number; partner: number } {
  const all = Math.round(cents * 0.3);
  const theirs = partner ? Math.min(all, Math.round(cents * 0.2)) : 0;
  return { staff: all - theirs, partner: theirs };
}
