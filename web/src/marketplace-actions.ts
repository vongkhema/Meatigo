import { ApiError, api } from '@/lib/api'

export type MarketplaceResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> }

export type OrderView = {
  id: string
  orderNumber: string
  items: Array<{
    productId: number
    productName: string
    quantity: number
    unitPrice: number
    lineTotal: number
  }>
  subtotal: number
  deliveryFee: number
  estimatedTotal: number
  deliveryArea: 'central' | 'outer'
  address: string
  deliverySlot: string
  paymentMethod: 'KHQR' | 'ABA' | 'WING' | 'COD'
  status: string
  statusHistory: Array<{ status: string; occurredAt: string; note?: string }>
  createdAt: string
}

export type ReviewView = {
  id: string
  rating: number
  title: string
  comment: string
  reviewerName: string
  verifiedPurchase: boolean
  createdAt: string
}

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
  items?: Array<{ productId: number; name: string; qty: number; unitPrice: number; lineTotal: number }>
  history?: Array<{ status: string; note?: string | null; createdAt: string }>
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
  paymentMethod: (methods.includes(o.paymentMethod) ? o.paymentMethod : 'COD') as OrderView['paymentMethod'],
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
  message: error instanceof ApiError ? error.message : fallback,
})

export async function listOrdersAction(): Promise<MarketplaceResult<OrderView[]>> {
  try {
    const orders = await api<ApiOrder[]>('get', '/orders')
    return { ok: true, data: orders.map(toView) }
  } catch (error) {
    return fail(error, 'We could not load your orders.')
  }
}

export async function placeOrderAction(input: {
  items: Array<{ productId: number; quantity: number }>
  deliveryArea: string
  address: string
  deliverySlot: string
  paymentMethod: string
}): Promise<MarketplaceResult<OrderView>> {
  const fieldErrors: Record<string, string> = {}
  if (!Array.isArray(input.items) || !input.items.length) fieldErrors.cart = 'Your cart is empty.'
  if (!['central', 'outer'].includes(input.deliveryArea))
    fieldErrors.deliveryArea = 'Choose a delivery area.'
  if (typeof input.address !== 'string' || input.address.trim().length < 8)
    fieldErrors.address = 'Enter a complete delivery address.'
  if (typeof input.deliverySlot !== 'string' || !input.deliverySlot.trim())
    fieldErrors.deliverySlot = 'Choose a delivery slot.'
  if (!methods.includes(input.paymentMethod)) fieldErrors.paymentMethod = 'Choose a payment method.'
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: 'Check the highlighted fields.', fieldErrors }

  try {
    const order = await api<ApiOrder>('post', '/orders', {
      items: input.items.map((i) => ({ productId: Number(i.productId), quantity: Number(i.quantity) })),
      deliveryArea: input.deliveryArea,
      address: input.address.trim(),
      deliverySlot: input.deliverySlot.trim(),
      paymentMethod: input.paymentMethod,
    })
    return { ok: true, data: toView(order) }
  } catch (error) {
    return fail(error, 'We could not place your order.')
  }
}

// Favorites are kept in this browser for now
const FAVORITES_KEY = 'meatigo-favorites'

const readFavorites = (): number[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.map(Number) : []
  } catch {
    return []
  }
}

export async function listFavoriteProductIdsAction(): Promise<MarketplaceResult<number[]>> {
  return { ok: true, data: readFavorites() }
}

export async function toggleFavoriteAction(
  productId: number,
): Promise<MarketplaceResult<{ active: boolean }>> {
  const current = readFavorites()
  const active = !current.includes(Number(productId))
  const next = active ? [...current, Number(productId)] : current.filter((id) => id !== Number(productId))
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
  } catch {}
  return { ok: true, data: { active } }
}

// Reviews need their own API endpoints, which come later
export async function listReviewsAction(_productId: number): Promise<MarketplaceResult<ReviewView[]>> {
  return { ok: true, data: [] }
}

export async function createReviewAction(_input: {
  productId: number
  rating: number
  title: string
  comment: string
}): Promise<MarketplaceResult<ReviewView>> {
  return { ok: false, message: 'Reviews are coming soon.' }
}
