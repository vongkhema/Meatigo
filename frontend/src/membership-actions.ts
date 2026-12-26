import { ApiError, api } from '@/lib/api'

import type { MarketplaceResult } from './marketplace-actions'

export type MembershipView = {
  tier: string | null
  expiresAt?: string
  freeDeliveriesLeft?: number | null
}

const fail = (error: unknown, fallback: string) => ({
  ok: false as const,
  message: error instanceof ApiError ? error.message : fallback,
})

export async function myMembershipAction(): Promise<MarketplaceResult<MembershipView>> {
  try {
    const data = await api<MembershipView>('get', '/membership/me')
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not load your membership.')
  }
}

export async function subscribeMembershipAction(
  tier: string,
  period: 'month' | 'year',
): Promise<MarketplaceResult<{ orderNo: string }>> {
  try {
    const data = await api<{ orderNo: string }>('post', '/membership/subscribe', { tier, period })
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'Please sign in first, then choose a plan.')
  }
}

export async function cancelMembershipAction(): Promise<MarketplaceResult<{ tier: null }>> {
  try {
    const data = await api<{ tier: null }>('post', '/membership/cancel')
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not cancel your membership.')
  }
}
