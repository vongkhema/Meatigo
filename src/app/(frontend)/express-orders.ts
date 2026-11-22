'use server'

import { ExpressApiError, expressApi } from '@/lib/express-api'

import type { MarketplaceResult, OrderView } from './marketplace-actions'

type ApiOrder = {
  id: string
  orderNo: string
  status: string
  deliveryArea: string
  address: string
  deliverySlot: string
  paymentMethod: string
  subtotal: number
  deliveryFee: number
  total: number
  createdAt: string
  items?: Array<{
    productId: number
    name: string
    qty: number
    unitPrice: number
    lineTotal: number
  }>
  history?: Array<{ status: string; note?: string | null; createdAt: string }>
}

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

const methods = ['KHQR', 'ABA', 'WING', 'COD']

const toView = (o: ApiOrder): OrderView => ({
  id: o.id,
  orderNumber: o.orderNo,
  items: (o.items ?? []).map((i) => ({
    productId: i.productId,
    productName: i.name,
    quantity: i.qty,
    unitPrice: i.unitPrice,
    lineTotal: i.lineTotal,
  })),
  subtotal: o.subtotal,
  deliveryFee: o.deliveryFee,
  estimatedTotal: o.total,
  deliveryArea: o.deliveryArea === 'outer' ? 'outer' : 'central',
  address: o.address,
  deliverySlot: o.deliverySlot,
  paymentMethod: (methods.includes(o.paymentMethod)
    ? o.paymentMethod
    : 'COD') as OrderView['paymentMethod'],
  status: o.status,
  statusHistory: (o.history ?? []).map((h) => ({
    status: h.status,
    occurredAt: h.createdAt,
    note: h.note ?? undefined,
  })),
  createdAt: o.createdAt,
})

const fail = (error: unknown, fallback: string) => ({
  ok: false as const,
  message: error instanceof ExpressApiError ? error.message : fallback,
})

export async function expressPlaceOrder(input: {
  items: Array<{ productId: number; quantity: number }>
  deliveryArea: string
  address: string
  deliverySlot: string
  paymentMethod: string
}): Promise<MarketplaceResult<OrderView>> {
  try {
    const order = await expressApi<ApiOrder>('post', '/orders', input)
    return { ok: true, data: toView(order) }
  } catch (error) {
    return fail(error, 'We could not place your order.')
  }
}

export async function expressListOrders(): Promise<MarketplaceResult<OrderView[]>> {
  try {
    const orders = await expressApi<ApiOrder[]>('get', '/orders')
    return { ok: true, data: orders.map(toView) }
  } catch (error) {
    return fail(error, 'We could not load your orders.')
  }
}

export async function createKhqrAction(orderNo: string): Promise<MarketplaceResult<KhqrView>> {
  try {
    const data = await expressApi<KhqrView>('post', `/payments/${encodeURIComponent(orderNo)}/khqr`)
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not create the KHQR code.')
  }
}

export async function paymentStatusAction(
  orderNo: string,
): Promise<MarketplaceResult<PaymentStatusView>> {
  try {
    const data = await expressApi<PaymentStatusView>(
      'get',
      `/payments/${encodeURIComponent(orderNo)}/status`,
    )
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
    const data = await expressApi<{ paymentStatus: string }>(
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
    const data = await expressApi<{ paymentStatus: string }>(
      'post',
      `/payments/${encodeURIComponent(orderNo)}/simulate-paid`,
    )
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not confirm the payment.')
  }
}
