'use server'

import { ExpressApiError, expressApi } from '@/lib/express-api'

export type AdminPayment = {
  id: string
  orderNo: string
  orderStatus: string
  method: string
  status: string
  amount: number
  note: string | null
  customerName: string
  customerEmail: string
  createdAt: string
  paidAt: string | null
}

type Result<T> = { ok: true; data: T } | { ok: false; message: string }

const fail = (error: unknown, fallback: string) => ({
  ok: false as const,
  message: error instanceof ExpressApiError ? error.message : fallback,
})

export async function listAdminPaymentsAction(status: string): Promise<Result<AdminPayment[]>> {
  try {
    const query = status ? `?status=${encodeURIComponent(status)}` : ''
    const data = await expressApi<AdminPayment[]>('get', `/admin/payments${query}`)
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not load payments.')
  }
}

export async function confirmPaymentAction(id: string): Promise<Result<null>> {
  try {
    await expressApi('post', `/admin/payments/${encodeURIComponent(id)}/confirm`)
    return { ok: true, data: null }
  } catch (error) {
    return fail(error, 'We could not confirm the payment.')
  }
}

export async function rejectPaymentAction(id: string, reason?: string): Promise<Result<null>> {
  try {
    await expressApi('post', `/admin/payments/${encodeURIComponent(id)}/reject`, { reason })
    return { ok: true, data: null }
  } catch (error) {
    return fail(error, 'We could not reject the payment.')
  }
}
