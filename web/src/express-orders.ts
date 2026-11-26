import { ApiError, api } from '@/lib/api'

import type { MarketplaceResult } from './marketplace-actions'

export type KhqrView = {
  orderNo: string
  status: string
  amount: number
  currency: string
  merchantName: string
  qr: string
  qrImage: string
  expiresAt: string
  simulation: boolean
}

export type PaymentStatusView = {
  orderNo: string
  orderStatus: string
  paymentStatus: string
  expiresAt: string | null
  paidAt: string | null
}

const fail = (error: unknown, fallback: string) => ({
  ok: false as const,
  message: error instanceof ApiError ? error.message : fallback,
})

export async function createKhqrAction(orderNo: string): Promise<MarketplaceResult<KhqrView>> {
  try {
    const data = await api<KhqrView>('post', `/payments/${encodeURIComponent(orderNo)}/khqr`)
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not create the KHQR code.')
  }
}

export async function paymentStatusAction(
  orderNo: string,
): Promise<MarketplaceResult<PaymentStatusView>> {
  try {
    const data = await api<PaymentStatusView>('get', `/payments/${encodeURIComponent(orderNo)}/status`)
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not check the payment.')
  }
}

export async function claimPaymentAction(
  orderNo: string,
  reference?: string,
): Promise<MarketplaceResult<{ paymentStatus: string }>> {
  try {
    const data = await api<{ paymentStatus: string }>(
      'post',
      `/payments/${encodeURIComponent(orderNo)}/claim`,
      { reference },
    )
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not submit your payment.')
  }
}

export async function simulatePaidAction(
  orderNo: string,
): Promise<MarketplaceResult<{ paymentStatus: string }>> {
  try {
    const data = await api<{ paymentStatus: string }>(
      'post',
      `/payments/${encodeURIComponent(orderNo)}/simulate-paid`,
    )
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not confirm the payment.')
  }
}
