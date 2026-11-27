export const PLANS = {
  BRONZE: { label: "Bronze", discount: 0.05, freeDeliveries: 1, monthlyCents: 499, yearlyCents: 5089 },
  SILVER: { label: "Silver", discount: 0.1, freeDeliveries: 2, monthlyCents: 999, yearlyCents: 10190 },
  GOLD: { label: "Gold", discount: 0.15, freeDeliveries: Infinity, monthlyCents: 1999, yearlyCents: 20390 },
} as const;

export type Tier = keyof typeof PLANS;

const DAY = 24 * 60 * 60 * 1000;

// Returns the user's active membership (resetting the monthly free-delivery counter when due).
export async function getActiveMembership(tx: any, userId: string) {
  const m = await tx.membership.findUnique({ where: { userId } });
  if (!m || m.expiresAt <= new Date()) return null;
  if (Date.now() - m.periodStart.getTime() >= 30 * DAY) {
    return tx.membership.update({
      where: { userId },
      data: { periodStart: new Date(), freeDeliveriesUsed: 0 },
    });
  }
  return m;
}

export async function activateMembership(
  tx: any,
  userId: string,
  tier: Tier,
  period: "month" | "year",
) {
  const now = new Date();
  const existing = await tx.membership.findUnique({ where: { userId } });
  const base =
    existing && existing.expiresAt > now && existing.tier === tier ? existing.expiresAt : now;
  const expiresAt = new Date(base.getTime() + (period === "year" ? 365 : 30) * DAY);
  const data = { tier, expiresAt, startsAt: now, periodStart: now, freeDeliveriesUsed: 0 };
  return tx.membership.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}
