'use server'

import { currentAppUserDocument } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { expressListOrders, expressPlaceOrder } from './express-orders'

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

const errorMessage = (error: unknown, fallback: string) => {
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }
  return fallback
}

const requireUser = async () => {
  const user = await currentAppUserDocument()
  if (!user) throw new Error('Sign in to continue.')
  return user
}

const relationshipId = (value: unknown) =>
  value && typeof value === 'object' && 'id' in value ? String(value.id) : String(value ?? '')

const toOrderView = (order: Record<string, unknown>): OrderView => ({
  id: String(order.id),
  orderNumber: String(order.orderNumber),
  items: (Array.isArray(order.items) ? order.items : []).map((item) => {
    const row = item as Record<string, unknown>
    return {
      productId: Number(row.productId),
      productName: String(row.productName),
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
      lineTotal: Number(row.lineTotal),
    }
  }),
  subtotal: Number(order.subtotal),
  deliveryFee: Number(order.deliveryFee),
  estimatedTotal: Number(order.estimatedTotal),
  deliveryArea: order.deliveryArea === 'outer' ? 'outer' : 'central',
  address: String(order.address),
  deliverySlot: String(order.deliverySlot),
  paymentMethod:
    order.paymentMethod === 'WING' ? 'WING' : order.paymentMethod === 'COD' ? 'COD' : 'ABA',
  status: String(order.status ?? 'placed'),
  statusHistory: (Array.isArray(order.statusHistory) ? order.statusHistory : []).map((entry) => {
    const row = entry as Record<string, unknown>
    return {
      status: String(row.status),
      occurredAt: String(row.occurredAt),
      note: row.note ? String(row.note) : undefined,
    }
  }),
  createdAt: String(order.createdAt),
})

export async function listOrdersAction(): Promise<MarketplaceResult<OrderView[]>> {
  if (process.env.AUTH_PROVIDER === 'express') return expressListOrders()
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'orders',
      user,
      overrideAccess: false,
      depth: 0,
      limit: 100,
      sort: '-createdAt',
    })
    return {
      ok: true,
      data: result.docs.map((order) => toOrderView(order as unknown as Record<string, unknown>)),
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not load your orders.') }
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
  if (!['KHQR', 'ABA', 'WING', 'COD'].includes(input.paymentMethod))
    fieldErrors.paymentMethod = 'Choose a payment method.'
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: 'Check the highlighted fields.', fieldErrors }
  if (process.env.AUTH_PROVIDER === 'express') return expressPlaceOrder(input)

  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const order = await payload.create({
      collection: 'orders',
      user,
      overrideAccess: false,
      context: { marketplaceOrderCreate: true },
      data: {
        items: input.items.map((item) => ({
          productId: Number(item.productId),
          quantity: Number(item.quantity),
        })),
        deliveryArea: input.deliveryArea,
        address: input.address.trim(),
        deliverySlot: input.deliverySlot.trim(),
        paymentMethod: input.paymentMethod,
      } as never,
      depth: 0,
    })
    return { ok: true, data: toOrderView(order as unknown as Record<string, unknown>) }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not place your order.') }
  }
}

export async function listFavoriteProductIdsAction(): Promise<MarketplaceResult<number[]>> {
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'favorites',
      user,
      overrideAccess: false,
      depth: 0,
      limit: 100,
    })
    return { ok: true, data: result.docs.map((favorite) => favorite.productId) }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not load your favorites.') }
  }
}

export async function toggleFavoriteAction(
  productId: number,
): Promise<MarketplaceResult<{ active: boolean }>> {
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const existing = await payload.find({
      collection: 'favorites',
      user,
      overrideAccess: false,
      where: { productId: { equals: Number(productId) } },
      depth: 0,
      limit: 1,
    })
    if (existing.docs[0]) {
      await payload.delete({
        collection: 'favorites',
        id: relationshipId(existing.docs[0].id),
        user,
        overrideAccess: false,
      })
      return { ok: true, data: { active: false } }
    }
    await payload.create({
      collection: 'favorites',
      user,
      overrideAccess: false,
      data: { productId: Number(productId), user: relationshipId(user.id) },
    })
    return { ok: true, data: { active: true } }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not update your favorites.') }
  }
}

export async function listReviewsAction(
  productId: number,
): Promise<MarketplaceResult<ReviewView[]>> {
  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'reviews',
      overrideAccess: false,
      where: { productId: { equals: Number(productId) } },
      depth: 0,
      limit: 100,
      sort: '-createdAt',
    })
    return {
      ok: true,
      data: result.docs.map((review) => ({
        id: String(review.id),
        rating: review.rating,
        title: review.title ?? '',
        comment: review.comment,
        reviewerName: review.reviewerName,
        verifiedPurchase: review.verifiedPurchase ?? false,
        createdAt: review.createdAt,
      })),
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not load reviews.') }
  }
}

export async function createReviewAction(input: {
  productId: number
  rating: number
  title: string
  comment: string
}): Promise<MarketplaceResult<ReviewView>> {
  const fieldErrors: Record<string, string> = {}
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
    fieldErrors.rating = 'Choose a rating.'
  if (typeof input.title !== 'string' || input.title.trim().length > 100)
    fieldErrors.title = 'Keep the title under 100 characters.'
  if (
    typeof input.comment !== 'string' ||
    input.comment.trim().length < 10 ||
    input.comment.trim().length > 800
  ) {
    fieldErrors.comment = 'Write between 10 and 800 characters.'
  }
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: 'Check your review.', fieldErrors }

  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const review = await payload.create({
      collection: 'reviews',
      user,
      overrideAccess: false,
      data: {
        productId: Number(input.productId),
        author: relationshipId(user.id),
        reviewerName: String(user.fullName ?? 'Meatigo customer'),
        rating: input.rating,
        title: input.title.trim() || undefined,
        comment: input.comment.trim(),
      },
      depth: 0,
    })
    return {
      ok: true,
      data: {
        id: String(review.id),
        rating: review.rating,
        title: review.title ?? '',
        comment: review.comment,
        reviewerName: review.reviewerName,
        verifiedPurchase: review.verifiedPurchase ?? false,
        createdAt: review.createdAt,
      },
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not publish your review.') }
  }
}
