'use server'

import { appAuth } from '@/lib/app-auth'
import type { AppUserView } from '@/lib/auth-types'
import {
  getFallbackStore,
  type StoredAddress,
  type StoredDeliveryZone,
  type StoredOrder,
  type StoredProduct,
  type StoredReview,
  type StoredSupportTicket,
} from '@/lib/fallback-store'
import { getSupabaseAdminClient, isSupabaseConfigured } from '@/lib/supabase'
import productsData from './products.json'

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
  deliveryArea: string
  address: string
  deliverySlot: string
  paymentMethod: 'ABA' | 'WING' | 'COD'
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

export type AddressView = {
  id: string
  label: string
  recipientName: string
  phone: string
  deliveryArea: string
  streetAddress: string
  isDefault: boolean
}

export type DeliveryZoneView = {
  id: string
  code: string
  name: string
  coveredDistricts: string
  feeUsd: number
  freeOverUsd?: number | null
  isActive: boolean
}

export type CatalogProductView = {
  id: number
  sellerId?: string | null
  name: string
  category: string
  group: string
  price: number
  oldPrice?: number
  size: string
  stock: boolean
  stockQty: number
  image: string
  description: string
  tags: string[]
  farm: string
  location: string
  province: string
  sellerType: string
  organic: boolean
  harvestDate: string
  batch: string
  imported?: boolean
  countryOfOrigin?: string
  condition?: string
  packingDate?: string
  bestBeforeDate?: string
  storageTemperature?: string
  supplierName?: string
  priceUnit?: string
  approvalStatus?: string
  reviewNote?: string
  isActive?: boolean
}

export type SupportTicketView = {
  id: string
  orderNumber?: string
  subject: string
  message: string
  ticketType: string
  status: 'open' | 'in_review' | 'resolved' | 'rejected'
  resolutionNote?: string
  userEmail?: string
  createdAt: string
}

export type SellerOverviewView = {
  activeProducts: number
  draftOrPendingProducts: number
  openOrders: number
  completedOrders: number
  grossSales: number
  netEarnings: number
}

export type AdminDashboardView = {
  customers: number
  sellers: number
  orders: number
  products: number
  pendingSellers: number
  pendingProducts: number
  openTickets: number
}

const seedCatalogMap = new Map(
  (productsData as Array<Record<string, unknown>>).map((p) => [
    Number(p.id),
    {
      id: Number(p.id),
      name: String(p.name ?? ''),
      category: String(p.category ?? ''),
      group: String(p.group ?? ''),
      price: Number(p.price ?? 0),
      oldPrice: p.oldPrice !== undefined ? Number(p.oldPrice) : undefined,
      size: String(p.size ?? 'Estimated 0.8–1.2kg'),
      stock: Boolean(p.stock ?? true),
      stockQty: p.stock ? 25 : 0,
      image: String(p.image ?? '/placeholders/red-meat.svg'),
      description: String(p.description ?? ''),
      tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
      farm: String(p.farm ?? ''),
      location: String(p.location ?? ''),
      province: String(p.province ?? ''),
      sellerType: String(p.sellerType ?? ''),
      organic: Boolean(p.organic),
      harvestDate: String(p.harvestDate ?? ''),
      batch: String(p.batch ?? ''),
      imported: Boolean(p.imported),
      countryOfOrigin: p.countryOfOrigin ? String(p.countryOfOrigin) : undefined,
      condition: p.condition ? String(p.condition) : undefined,
      packingDate: p.packingDate ? String(p.packingDate) : undefined,
      bestBeforeDate: p.bestBeforeDate ? String(p.bestBeforeDate) : undefined,
      storageTemperature: p.storageTemperature ? String(p.storageTemperature) : undefined,
      supplierName: p.supplierName ? String(p.supplierName) : undefined,
      priceUnit: p.priceUnit ? String(p.priceUnit) : 'per kg',
      approvalStatus: 'approved',
      isActive: true,
    } satisfies CatalogProductView,
  ]),
)

const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) return error.message
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return fallback
}

async function requireUser(): Promise<AppUserView> {
  const user = await appAuth.currentUser()
  if (!user) throw new Error('Sign in to continue.')
  return user
}

async function requireRole(roles: Array<AppUserView['accountType']>): Promise<AppUserView> {
  const user = await requireUser()
  if (!roles.includes(user.accountType)) {
    throw new Error('You do not have permission for this action.')
  }
  return user
}

function mapSupabaseProduct(row: Record<string, unknown>): CatalogProductView {
  return {
    id: Number(row.id),
    sellerId: row.seller_id ? String(row.seller_id) : null,
    name: String(row.name ?? ''),
    category: String(row.category ?? ''),
    group: String(row.group_name ?? ''),
    price: Number(row.price ?? 0),
    oldPrice: row.old_price !== null && row.old_price !== undefined ? Number(row.old_price) : undefined,
    size: String(row.size ?? 'Estimated 0.8–1.2kg'),
    stock: Boolean(row.stock),
    stockQty: Number(row.stock_qty ?? 0),
    image: String(row.image_url ?? '/placeholders/red-meat.svg'),
    description: String(row.description ?? ''),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    farm: String(row.farm_name ?? ''),
    location: String(row.location ?? 'Phnom Penh'),
    province: String(row.province ?? 'Phnom Penh'),
    sellerType: String(row.seller_type ?? 'Livestock Farmer'),
    organic: Boolean(row.organic),
    harvestDate: String(row.harvest_date ?? ''),
    batch: String(row.batch ?? ''),
    imported: Boolean(row.imported),
    countryOfOrigin: row.country_of_origin ? String(row.country_of_origin) : undefined,
    condition: row.condition ? String(row.condition) : undefined,
    packingDate: row.packing_date ? String(row.packing_date) : undefined,
    bestBeforeDate: row.best_before_date ? String(row.best_before_date) : undefined,
    storageTemperature: row.storage_temperature ? String(row.storage_temperature) : undefined,
    supplierName: row.supplier_name ? String(row.supplier_name) : undefined,
    priceUnit: row.price_unit ? String(row.price_unit) : 'per kg',
    approvalStatus: String(row.approval_status ?? 'approved'),
    reviewNote: row.review_note ? String(row.review_note) : undefined,
    isActive: row.is_active !== false,
  }
}

function mapSupabaseOrder(
  row: Record<string, unknown>,
  items: Array<Record<string, unknown>>,
): OrderView {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    items: items.map((item) => ({
      productId: Number(item.product_id),
      productName: String(item.product_name),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      lineTotal: Number(item.line_total),
    })),
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    estimatedTotal: Number(row.estimated_total),
    deliveryArea: String(row.delivery_area ?? 'central'),
    address: String(row.address),
    deliverySlot: String(row.delivery_slot),
    paymentMethod:
      row.payment_method === 'WING' ? 'WING' : row.payment_method === 'COD' ? 'COD' : 'ABA',
    status: String(row.status ?? 'placed'),
    statusHistory: Array.isArray(row.status_history)
      ? (row.status_history as Array<Record<string, unknown>>).map((entry) => ({
          status: String(entry.status),
          occurredAt: String(entry.occurredAt),
          note: entry.note ? String(entry.note) : undefined,
        }))
      : [],
    createdAt: String(row.created_at),
  }
}

function fallbackOrderToView(order: StoredOrder): OrderView {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    items: order.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    estimatedTotal: order.estimatedTotal,
    deliveryArea: order.deliveryArea,
    address: order.address,
    deliverySlot: order.deliverySlot,
    paymentMethod: order.paymentMethod,
    status: order.status,
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
  }
}

export async function listCatalogProductsAction(): Promise<MarketplaceResult<CatalogProductView[]>> {
  try {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('approval_status', 'approved')
        .eq('is_active', true)
        .order('id', { ascending: true })

      if (error) throw new Error(error.message)

      const dbProducts = (data ?? []).map((row) =>
        mapSupabaseProduct(row as Record<string, unknown>),
      )
      const byId = new Map<number, CatalogProductView>()
      for (const seed of seedCatalogMap.values()) {
        byId.set(seed.id, seed)
      }
      for (const dbProd of dbProducts) {
        byId.set(dbProd.id, dbProd)
      }
      return { ok: true, data: Array.from(byId.values()) }
    }

    const store = getFallbackStore()
    const list = Array.from(store.products.values()).filter(
      (p) => p.approvalStatus === 'approved' && p.isActive,
    )
    return { ok: true, data: list }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load catalog products.') }
  }
}

export async function listDeliveryZonesAction(): Promise<MarketplaceResult<DeliveryZoneView[]>> {
  try {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('delivery_zones')
        .select('*')
        .eq('is_active', true)
        .order('fee_usd', { ascending: true })
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => ({
          id: String(row.id),
          code: String(row.code),
          name: String(row.name),
          coveredDistricts: String(row.covered_districts),
          feeUsd: Number(row.fee_usd),
          freeOverUsd:
            row.free_over_usd !== null && row.free_over_usd !== undefined
              ? Number(row.free_over_usd)
              : null,
          isActive: Boolean(row.is_active),
        })),
      }
    }

    const zones = Array.from(getFallbackStore().deliveryZones.values()).filter((z) => z.isActive)
    return { ok: true, data: zones }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load delivery zones.') }
  }
}

export async function listOrdersAction(): Promise<MarketplaceResult<OrderView[]>> {
  try {
    const user = await requireUser()
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      let query = supabase.from('orders').select('*').order('created_at', { ascending: false })
      if (user.accountType !== 'admin') {
        query = query.eq('customer_id', String(user.id))
      }
      const { data: orders, error } = await query.limit(100)
      if (error) throw new Error(error.message)

      const orderIds = (orders ?? []).map((o) => String(o.id))
      const itemsByOrder = new Map<string, Array<Record<string, unknown>>>()
      if (orderIds.length > 0) {
        const { data: items } = await supabase
          .from('order_items')
          .select('*')
          .in('order_id', orderIds)
        for (const item of items ?? []) {
          const oid = String(item.order_id)
          const list = itemsByOrder.get(oid) ?? []
          list.push(item as Record<string, unknown>)
          itemsByOrder.set(oid, list)
        }
      }

      return {
        ok: true,
        data: (orders ?? []).map((order) =>
          mapSupabaseOrder(
            order as Record<string, unknown>,
            itemsByOrder.get(String(order.id)) ?? [],
          ),
        ),
      }
    }

    const store = getFallbackStore()
    const list = Array.from(store.orders.values())
      .filter((o) => user.accountType === 'admin' || o.customerId === String(user.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(fallbackOrderToView)
    return { ok: true, data: list }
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
  if (typeof input.deliveryArea !== 'string' || !input.deliveryArea.trim())
    fieldErrors.deliveryArea = 'Choose a delivery area.'
  if (typeof input.address !== 'string' || input.address.trim().length < 8)
    fieldErrors.address = 'Enter a complete delivery address.'
  if (typeof input.deliverySlot !== 'string' || !input.deliverySlot.trim())
    fieldErrors.deliverySlot = 'Choose a delivery slot.'
  if (!['ABA', 'WING', 'COD'].includes(input.paymentMethod))
    fieldErrors.paymentMethod = 'Choose a payment method.'
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: 'Check the highlighted fields.', fieldErrors }

  try {
    const user = await requireUser()
    const catalogRes = await listCatalogProductsAction()
    if (!catalogRes.ok) throw new Error(catalogRes.message)
    const catalogMap = new Map(catalogRes.data.map((p) => [p.id, p]))

    const resolvedItems = input.items.map((raw) => {
      const productId = Number(raw.productId)
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(raw.quantity))))
      const product = catalogMap.get(productId)
      if (!product || !product.stock || !Number.isFinite(quantity)) {
        throw new Error('One or more order items are unavailable.')
      }
      return {
        productId,
        productName: product.name,
        sellerId: product.sellerId ?? null,
        quantity,
        unitPrice: product.price,
        lineTotal: Number((product.price * quantity).toFixed(2)),
      }
    })

    const subtotal = Number(
      resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
    )

    const zonesRes = await listDeliveryZonesAction()
    const zone = zonesRes.ok
      ? zonesRes.data.find((z) => z.code === input.deliveryArea || z.id === input.deliveryArea)
      : undefined
    const deliveryFee = zone
      ? zone.freeOverUsd !== null &&
        zone.freeOverUsd !== undefined &&
        subtotal >= zone.freeOverUsd
        ? 0
        : zone.feeUsd
      : input.deliveryArea === 'central' && subtotal >= 75
        ? 0
        : input.deliveryArea === 'central'
          ? 3
          : 6

    const estimatedTotal = Number((subtotal + deliveryFee).toFixed(2))
    const orderNumber = `MG-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`
    const now = new Date().toISOString()
    const statusHistory = [
      { status: 'placed', occurredAt: now, note: 'Order received by Meatigo.' },
    ]

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data: orderRow, error: orderError } = await supabase
        .from('orders')
        .insert({
          order_number: orderNumber,
          customer_id: String(user.id),
          subtotal,
          delivery_fee: deliveryFee,
          estimated_total: estimatedTotal,
          delivery_area: input.deliveryArea,
          address: input.address.trim(),
          delivery_slot: input.deliverySlot.trim(),
          payment_method: input.paymentMethod,
          status: 'placed',
          status_history: statusHistory,
        })
        .select('*')
        .single()

      if (orderError || !orderRow) {
        throw new Error(orderError?.message || 'We could not place your order.')
      }

      const itemRows = resolvedItems.map((item) => ({
        order_id: orderRow.id,
        product_id: item.productId,
        product_name: item.productName,
        seller_id: item.sellerId,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        line_total: item.lineTotal,
      }))

      const { data: insertedItems, error: itemsError } = await supabase
        .from('order_items')
        .insert(itemRows)
        .select('*')

      if (itemsError) throw new Error(itemsError.message)

      return {
        ok: true,
        data: mapSupabaseOrder(
          orderRow as Record<string, unknown>,
          (insertedItems ?? []) as Array<Record<string, unknown>>,
        ),
      }
    }

    const store = getFallbackStore()
    const order: StoredOrder = {
      id: crypto.randomUUID(),
      orderNumber,
      customerId: String(user.id),
      items: resolvedItems,
      subtotal,
      deliveryFee,
      estimatedTotal,
      deliveryArea: input.deliveryArea,
      address: input.address.trim(),
      deliverySlot: input.deliverySlot.trim(),
      paymentMethod: input.paymentMethod as 'ABA' | 'WING' | 'COD',
      status: 'placed',
      statusHistory,
      createdAt: now,
    }
    store.orders.set(order.id, order)
    return { ok: true, data: fallbackOrderToView(order) }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not place your order.') }
  }
}

export async function cancelOrderAction(orderId: string): Promise<MarketplaceResult<OrderView>> {
  try {
    const user = await requireUser()
    const now = new Date().toISOString()

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data: existing, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single()
      if (error || !existing) throw new Error('Order not found.')
      if (user.accountType !== 'admin' && String(existing.customer_id) !== String(user.id)) {
        throw new Error('You cannot modify this order.')
      }
      if (existing.status !== 'placed') {
        throw new Error('Only newly placed orders can be cancelled directly.')
      }

      const nextHistory = [
        ...(Array.isArray(existing.status_history) ? existing.status_history : []),
        { status: 'cancelled', occurredAt: now, note: 'Cancelled by customer.' },
      ]
      const { data: updated, error: updateErr } = await supabase
        .from('orders')
        .update({ status: 'cancelled', status_history: nextHistory })
        .eq('id', orderId)
        .select('*')
        .single()
      if (updateErr || !updated) throw new Error(updateErr?.message || 'Unable to cancel order.')

      const { data: items } = await supabase.from('order_items').select('*').eq('order_id', orderId)
      return {
        ok: true,
        data: mapSupabaseOrder(
          updated as Record<string, unknown>,
          (items ?? []) as Array<Record<string, unknown>>,
        ),
      }
    }

    const store = getFallbackStore()
    const order = store.orders.get(orderId)
    if (!order) throw new Error('Order not found.')
    if (user.accountType !== 'admin' && order.customerId !== String(user.id)) {
      throw new Error('You cannot modify this order.')
    }
    if (order.status !== 'placed') {
      throw new Error('Only newly placed orders can be cancelled directly.')
    }
    order.status = 'cancelled'
    order.statusHistory.push({ status: 'cancelled', occurredAt: now, note: 'Cancelled by customer.' })
    store.orders.set(orderId, order)
    return { ok: true, data: fallbackOrderToView(order) }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to cancel order.') }
  }
}

export async function listFavoriteProductIdsAction(): Promise<MarketplaceResult<number[]>> {
  try {
    const user = await requireUser()
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('favorites')
        .select('product_id')
        .eq('user_id', String(user.id))
      if (error) throw new Error(error.message)
      return { ok: true, data: (data ?? []).map((row) => Number(row.product_id)) }
    }

    const favs = getFallbackStore().favorites.get(String(user.id))
    return { ok: true, data: favs ? Array.from(favs) : [] }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not load your favorites.') }
  }
}

export async function toggleFavoriteAction(
  productId: number,
): Promise<MarketplaceResult<{ active: boolean }>> {
  try {
    const user = await requireUser()
    const pid = Number(productId)

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data: existing } = await supabase
        .from('favorites')
        .select('id')
        .eq('user_id', String(user.id))
        .eq('product_id', pid)
        .maybeSingle()

      if (existing?.id) {
        const { error } = await supabase.from('favorites').delete().eq('id', existing.id)
        if (error) throw new Error(error.message)
        return { ok: true, data: { active: false } }
      }

      const { error } = await supabase
        .from('favorites')
        .insert({ user_id: String(user.id), product_id: pid })
      if (error) throw new Error(error.message)
      return { ok: true, data: { active: true } }
    }

    const store = getFallbackStore()
    let set = store.favorites.get(String(user.id))
    if (!set) {
      set = new Set()
      store.favorites.set(String(user.id), set)
    }
    if (set.has(pid)) {
      set.delete(pid)
      return { ok: true, data: { active: false } }
    }
    set.add(pid)
    return { ok: true, data: { active: true } }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not update your favorites.') }
  }
}

export async function listReviewsAction(
  productId: number,
): Promise<MarketplaceResult<ReviewView[]>> {
  try {
    const pid = Number(productId)
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('product_id', pid)
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => ({
          id: String(row.id),
          rating: Number(row.rating),
          title: row.title ? String(row.title) : '',
          comment: String(row.comment),
          reviewerName: String(row.reviewer_name),
          verifiedPurchase: Boolean(row.verified_purchase),
          createdAt: String(row.created_at),
        })),
      }
    }

    const list = Array.from(getFallbackStore().reviews.values())
      .filter((r) => r.productId === pid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        reviewerName: r.reviewerName,
        verifiedPurchase: r.verifiedPurchase,
        createdAt: r.createdAt,
      }))
    return { ok: true, data: list }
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
    const pid = Number(input.productId)

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data: existing } = await supabase
        .from('reviews')
        .select('id')
        .eq('author_id', String(user.id))
        .eq('product_id', pid)
        .maybeSingle()
      if (existing) throw new Error('You have already reviewed this product.')

      const { data: deliveredOrders } = await supabase
        .from('orders')
        .select('id, order_items!inner(product_id)')
        .eq('customer_id', String(user.id))
        .in('status', ['delivered', 'completed'])
        .eq('order_items.product_id', pid)
        .limit(1)

      const verifiedPurchase = Boolean(deliveredOrders && deliveredOrders.length > 0)

      const { data: review, error } = await supabase
        .from('reviews')
        .insert({
          product_id: pid,
          author_id: String(user.id),
          reviewer_name: user.fullName || 'Meatigo customer',
          rating: input.rating,
          title: input.title.trim() || null,
          comment: input.comment.trim(),
          verified_purchase: verifiedPurchase,
        })
        .select('*')
        .single()

      if (error || !review) throw new Error(error?.message || 'Unable to publish your review.')

      return {
        ok: true,
        data: {
          id: String(review.id),
          rating: Number(review.rating),
          title: review.title ? String(review.title) : '',
          comment: String(review.comment),
          reviewerName: String(review.reviewer_name),
          verifiedPurchase: Boolean(review.verified_purchase),
          createdAt: String(review.created_at),
        },
      }
    }

    const store = getFallbackStore()
    for (const existing of store.reviews.values()) {
      if (existing.authorId === String(user.id) && existing.productId === pid) {
        throw new Error('You have already reviewed this product.')
      }
    }
    const verifiedPurchase = Array.from(store.orders.values()).some(
      (o) =>
        o.customerId === String(user.id) &&
        ['delivered', 'completed'].includes(o.status) &&
        o.items.some((item) => item.productId === pid),
    )

    const review: StoredReview = {
      id: crypto.randomUUID(),
      productId: pid,
      authorId: String(user.id),
      reviewerName: user.fullName || 'Meatigo customer',
      rating: input.rating,
      title: input.title.trim(),
      comment: input.comment.trim(),
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    }
    store.reviews.set(review.id, review)
    return {
      ok: true,
      data: {
        id: review.id,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        reviewerName: review.reviewerName,
        verifiedPurchase: review.verifiedPurchase,
        createdAt: review.createdAt,
      },
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'We could not publish your review.') }
  }
}

// -----------------------------------------------------------------------------
// Customer Addresses
// -----------------------------------------------------------------------------
export async function listAddressesAction(): Promise<MarketplaceResult<AddressView[]>> {
  try {
    const user = await requireUser()
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('addresses')
        .select('*')
        .eq('user_id', String(user.id))
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => ({
          id: String(row.id),
          label: String(row.label),
          recipientName: String(row.recipient_name),
          phone: String(row.phone),
          deliveryArea: String(row.delivery_area),
          streetAddress: String(row.street_address),
          isDefault: Boolean(row.is_default),
        })),
      }
    }

    const list = Array.from(getFallbackStore().addresses.values())
      .filter((a) => a.userId === String(user.id))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
      .map((a) => ({
        id: a.id,
        label: a.label,
        recipientName: a.recipientName,
        phone: a.phone,
        deliveryArea: a.deliveryArea,
        streetAddress: a.streetAddress,
        isDefault: a.isDefault,
      }))
    return { ok: true, data: list }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load addresses.') }
  }
}

export async function saveAddressAction(input: {
  label: string
  recipientName: string
  phone: string
  deliveryArea: string
  streetAddress: string
  isDefault?: boolean
}): Promise<MarketplaceResult<AddressView>> {
  try {
    const user = await requireUser()
    if (!input.recipientName.trim() || !input.phone.trim() || input.streetAddress.trim().length < 6) {
      throw new Error('Enter recipient name, phone number, and street address.')
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      if (input.isDefault) {
        await supabase.from('addresses').update({ is_default: false }).eq('user_id', String(user.id))
      }
      const { data, error } = await supabase
        .from('addresses')
        .insert({
          user_id: String(user.id),
          label: input.label.trim() || 'Home',
          recipient_name: input.recipientName.trim(),
          phone: input.phone.trim(),
          delivery_area: input.deliveryArea || 'central',
          street_address: input.streetAddress.trim(),
          is_default: Boolean(input.isDefault),
        })
        .select('*')
        .single()
      if (error || !data) throw new Error(error?.message || 'Unable to save address.')
      return {
        ok: true,
        data: {
          id: String(data.id),
          label: String(data.label),
          recipientName: String(data.recipient_name),
          phone: String(data.phone),
          deliveryArea: String(data.delivery_area),
          streetAddress: String(data.street_address),
          isDefault: Boolean(data.is_default),
        },
      }
    }

    const store = getFallbackStore()
    if (input.isDefault) {
      for (const existing of store.addresses.values()) {
        if (existing.userId === String(user.id)) existing.isDefault = false
      }
    }
    const addr: StoredAddress = {
      id: crypto.randomUUID(),
      userId: String(user.id),
      label: input.label.trim() || 'Home',
      recipientName: input.recipientName.trim(),
      phone: input.phone.trim(),
      deliveryArea: input.deliveryArea || 'central',
      streetAddress: input.streetAddress.trim(),
      isDefault: Boolean(input.isDefault),
      createdAt: new Date().toISOString(),
    }
    store.addresses.set(addr.id, addr)
    return { ok: true, data: addr }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to save address.') }
  }
}

export async function deleteAddressAction(addressId: string): Promise<MarketplaceResult<boolean>> {
  try {
    const user = await requireUser()
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase
        .from('addresses')
        .delete()
        .eq('id', addressId)
        .eq('user_id', String(user.id))
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }
    const store = getFallbackStore()
    const addr = store.addresses.get(addressId)
    if (addr && addr.userId === String(user.id)) store.addresses.delete(addressId)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to remove address.') }
  }
}

// -----------------------------------------------------------------------------
// Public Contact, Newsletter, Membership & Support Tickets
// -----------------------------------------------------------------------------
export async function submitContactMessageAction(input: {
  firstName: string
  lastName: string
  email: string
  message: string
}): Promise<MarketplaceResult<boolean>> {
  try {
    if (
      !input.firstName.trim() ||
      !input.lastName.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()) ||
      input.message.trim().length < 5
    ) {
      throw new Error('Fill in your name, valid email, and message.')
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase.from('contact_messages').insert({
        first_name: input.firstName.trim(),
        last_name: input.lastName.trim(),
        email: input.email.trim().toLowerCase(),
        message: input.message.trim(),
      })
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    getFallbackStore().contactMessages.push({
      id: crypto.randomUUID(),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim().toLowerCase(),
      message: input.message.trim(),
      createdAt: new Date().toISOString(),
    })
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to send your message.') }
  }
}

export async function subscribeNewsletterAction(
  email: string,
): Promise<MarketplaceResult<boolean>> {
  try {
    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Enter a valid email address.')
    }
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase
        .from('newsletter_subscribers')
        .upsert({ email: cleanEmail }, { onConflict: 'email' })
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }
    getFallbackStore().newsletterEmails.add(cleanEmail)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to subscribe.') }
  }
}

export async function saveMembershipAction(input: {
  tier: string
  billingPeriod: 'month' | 'year'
  priceUsd: number
  fullName: string
  email: string
  phone: string
  address: string
}): Promise<MarketplaceResult<boolean>> {
  try {
    const user = await appAuth.currentUser()
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase.from('memberships').insert({
        user_id: user ? String(user.id) : null,
        tier: input.tier,
        billing_period: input.billingPeriod,
        price_usd: input.priceUsd,
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        address: input.address.trim(),
      })
      if (error) throw new Error(error.message)
      if (user) {
        await appAuth.updateProfile(String(user.id), { membershipTier: input.tier })
      }
      return { ok: true, data: true }
    }

    getFallbackStore().memberships.push({
      id: crypto.randomUUID(),
      userId: user ? String(user.id) : null,
      tier: input.tier,
      billingPeriod: input.billingPeriod,
      priceUsd: input.priceUsd,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      createdAt: new Date().toISOString(),
    })
    if (user) {
      await appAuth.updateProfile(String(user.id), { membershipTier: input.tier })
    }
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to save membership.') }
  }
}

export async function createSupportTicketAction(input: {
  orderNumber?: string
  subject: string
  message: string
  ticketType?: string
}): Promise<MarketplaceResult<SupportTicketView>> {
  try {
    const user = await requireUser()
    if (input.subject.trim().length < 3 || input.message.trim().length < 10) {
      throw new Error('Enter a subject and at least 10 characters describing your issue.')
    }
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('support_tickets')
        .insert({
          user_id: String(user.id),
          order_number: input.orderNumber?.trim() || null,
          subject: input.subject.trim(),
          message: input.message.trim(),
          ticket_type: input.ticketType || 'complaint',
          status: 'open',
        })
        .select('*')
        .single()
      if (error || !data) throw new Error(error?.message || 'Unable to submit request.')
      return {
        ok: true,
        data: {
          id: String(data.id),
          orderNumber: data.order_number ? String(data.order_number) : undefined,
          subject: String(data.subject),
          message: String(data.message),
          ticketType: String(data.ticket_type),
          status: data.status as SupportTicketView['status'],
          resolutionNote: data.resolution_note ? String(data.resolution_note) : undefined,
          userEmail: user.email,
          createdAt: String(data.created_at),
        },
      }
    }

    const ticket: StoredSupportTicket = {
      id: crypto.randomUUID(),
      userId: String(user.id),
      userEmail: user.email,
      orderNumber: input.orderNumber?.trim() || undefined,
      subject: input.subject.trim(),
      message: input.message.trim(),
      ticketType: input.ticketType || 'complaint',
      status: 'open',
      createdAt: new Date().toISOString(),
    }
    getFallbackStore().supportTickets.set(ticket.id, ticket)
    return { ok: true, data: ticket }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to submit support request.') }
  }
}

// -----------------------------------------------------------------------------
// Seller Workspace Actions
// -----------------------------------------------------------------------------
export async function listSellerProductsAction(): Promise<MarketplaceResult<CatalogProductView[]>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      let query = supabase.from('products').select('*').order('created_at', { ascending: false })
      if (user.accountType !== 'admin') {
        query = query.eq('seller_id', String(user.id))
      }
      const { data, error } = await query
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => mapSupabaseProduct(row as Record<string, unknown>)),
      }
    }

    const list = Array.from(getFallbackStore().products.values()).filter((p) =>
      user.accountType === 'admin' ? true : p.sellerId === String(user.id),
    )
    return { ok: true, data: list }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load seller products.') }
  }
}

export async function upsertSellerProductAction(input: {
  id?: number
  name: string
  category: string
  group: string
  price: number
  priceUnit: string
  stockQty: number
  countryOfOrigin: string
  batch: string
  description: string
  image?: string
  available: boolean
  submitForApproval: boolean
}): Promise<MarketplaceResult<CatalogProductView>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    if (input.name.trim().length < 2) throw new Error('Enter a product name.')
    if (!Number.isFinite(input.price) || input.price <= 0) throw new Error('Enter a valid price.')
    if (!Number.isFinite(input.stockQty) || input.stockQty < 0)
      throw new Error('Enter a valid stock quantity.')
    if (input.description.trim().length < 10)
      throw new Error('Description must be at least 10 characters.')

    if (input.submitForApproval && user.accountType === 'seller' && user.sellerStatus !== 'approved') {
      throw new Error('Your supplier account must be approved before submitting products live.')
    }

    const approvalStatus = input.submitForApproval ? 'pending' : 'draft'
    const farmName = user.businessName || user.fullName || 'Meatigo Supplier'
    const province = user.province || 'Phnom Penh'
    const imageUrl =
      input.image && input.image.trim()
        ? input.image.trim()
        : input.group === 'Poultry'
          ? '/placeholders/poultry.svg'
          : input.group === 'Seafood' || input.group === 'Fish'
            ? '/placeholders/seafood.svg'
            : '/placeholders/red-meat.svg'

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const payload = {
        seller_id: String(user.id),
        name: input.name.trim(),
        category: input.category,
        group_name: input.group,
        price: Number(input.price.toFixed(2)),
        price_unit: input.priceUnit || 'per kg',
        stock: input.available && input.stockQty > 0,
        stock_qty: Math.floor(input.stockQty),
        country_of_origin: input.countryOfOrigin.trim() || 'Cambodia',
        imported: input.countryOfOrigin.trim().toLowerCase() !== 'cambodia',
        batch: input.batch.trim() || `KH-${Date.now().toString(36).toUpperCase()}`,
        description: input.description.trim(),
        image_url: imageUrl,
        farm_name: farmName,
        location: province,
        province,
        is_active: input.available,
        approval_status: user.accountType === 'admin' && input.submitForApproval ? 'approved' : approvalStatus,
      }

      if (input.id) {
        const { data, error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', input.id)
          .eq('seller_id', String(user.id))
          .select('*')
          .single()
        if (error || !data) throw new Error(error?.message || 'Unable to update product.')
        return { ok: true, data: mapSupabaseProduct(data as Record<string, unknown>) }
      }

      const { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select('*')
        .single()
      if (error || !data) throw new Error(error?.message || 'Unable to save product.')
      return { ok: true, data: mapSupabaseProduct(data as Record<string, unknown>) }
    }

    const store = getFallbackStore()
    const id = input.id ?? store.nextProductId++
    const existing = store.products.get(id)
    if (existing && existing.sellerId !== String(user.id) && user.accountType !== 'admin') {
      throw new Error('You cannot edit another supplier’s product.')
    }

    const record: StoredProduct = {
      id,
      sellerId: String(user.id),
      name: input.name.trim(),
      category: input.category,
      group: input.group,
      price: Number(input.price.toFixed(2)),
      size: 'Estimated 0.8–1.2kg',
      stock: input.available && input.stockQty > 0,
      stockQty: Math.floor(input.stockQty),
      image: imageUrl,
      description: input.description.trim(),
      tags: [],
      farm: farmName,
      location: province,
      province,
      sellerType: 'Local Supplier',
      organic: false,
      harvestDate: new Date().toISOString().slice(0, 10),
      batch: input.batch.trim() || `KH-${Date.now().toString(36).toUpperCase()}`,
      imported: input.countryOfOrigin.trim().toLowerCase() !== 'cambodia',
      countryOfOrigin: input.countryOfOrigin.trim() || 'Cambodia',
      priceUnit: input.priceUnit || 'per kg',
      approvalStatus:
        user.accountType === 'admin' && input.submitForApproval ? 'approved' : approvalStatus,
      isActive: input.available,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    }
    store.products.set(id, record)
    return { ok: true, data: record }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to save product.') }
  }
}

export async function updateSellerProductStockAction(
  productId: number,
  stockQty: number,
): Promise<MarketplaceResult<CatalogProductView>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    const qty = Math.max(0, Math.floor(Number(stockQty)))
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      let query = supabase
        .from('products')
        .update({ stock_qty: qty, stock: qty > 0 })
        .eq('id', productId)
      if (user.accountType !== 'admin') query = query.eq('seller_id', String(user.id))
      const { data, error } = await query.select('*').single()
      if (error || !data) throw new Error(error?.message || 'Unable to update stock.')
      return { ok: true, data: mapSupabaseProduct(data as Record<string, unknown>) }
    }

    const store = getFallbackStore()
    const prod = store.products.get(productId)
    if (!prod || (user.accountType !== 'admin' && prod.sellerId !== String(user.id))) {
      throw new Error('Product not found.')
    }
    prod.stockQty = qty
    prod.stock = qty > 0 && prod.isActive
    store.products.set(productId, prod)
    return { ok: true, data: prod }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to update stock.') }
  }
}

export async function toggleSellerProductActiveAction(
  productId: number,
  isActive: boolean,
): Promise<MarketplaceResult<CatalogProductView>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      let query = supabase
        .from('products')
        .update({ is_active: isActive, stock: isActive })
        .eq('id', productId)
      if (user.accountType !== 'admin') query = query.eq('seller_id', String(user.id))
      const { data, error } = await query.select('*').single()
      if (error || !data) throw new Error(error?.message || 'Unable to update product.')
      return { ok: true, data: mapSupabaseProduct(data as Record<string, unknown>) }
    }

    const store = getFallbackStore()
    const prod = store.products.get(productId)
    if (!prod || (user.accountType !== 'admin' && prod.sellerId !== String(user.id))) {
      throw new Error('Product not found.')
    }
    prod.isActive = isActive
    prod.stock = isActive && prod.stockQty > 0
    store.products.set(productId, prod)
    return { ok: true, data: prod }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to update product status.') }
  }
}

export async function deleteSellerProductAction(
  productId: number,
): Promise<MarketplaceResult<boolean>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      let query = supabase.from('products').delete().eq('id', productId)
      if (user.accountType !== 'admin') query = query.eq('seller_id', String(user.id))
      const { error } = await query
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    const store = getFallbackStore()
    const prod = store.products.get(productId)
    if (!prod || (user.accountType !== 'admin' && prod.sellerId !== String(user.id))) {
      throw new Error('Product not found.')
    }
    store.products.delete(productId)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to delete product.') }
  }
}

export async function listSellerOrdersAction(): Promise<MarketplaceResult<OrderView[]>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data: items, error } = await supabase
        .from('order_items')
        .select('*')
        .eq('seller_id', String(user.id))
      if (error) throw new Error(error.message)

      const orderIds = Array.from(new Set((items ?? []).map((i) => String(i.order_id))))
      if (orderIds.length === 0) return { ok: true, data: [] }

      const { data: orders, error: ordersErr } = await supabase
        .from('orders')
        .select('*')
        .in('id', orderIds)
        .order('created_at', { ascending: false })
      if (ordersErr) throw new Error(ordersErr.message)

      return {
        ok: true,
        data: (orders ?? []).map((order) =>
          mapSupabaseOrder(
            order as Record<string, unknown>,
            (items ?? []).filter((i) => String(i.order_id) === String(order.id)) as Array<
              Record<string, unknown>
            >,
          ),
        ),
      }
    }

    const store = getFallbackStore()
    const list = Array.from(store.orders.values())
      .filter(
        (o) =>
          user.accountType === 'admin' ||
          o.items.some((item) => item.sellerId === String(user.id)),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(fallbackOrderToView)
    return { ok: true, data: list }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load incoming orders.') }
  }
}

export async function getSellerOverviewAction(): Promise<MarketplaceResult<SellerOverviewView>> {
  try {
    const [productsRes, ordersRes] = await Promise.all([
      listSellerProductsAction(),
      listSellerOrdersAction(),
    ])
    const products = productsRes.ok ? productsRes.data : []
    const orders = ordersRes.ok ? ordersRes.data : []
    const activeProducts = products.filter(
      (p) => p.approvalStatus === 'approved' && p.isActive,
    ).length
    const draftOrPendingProducts = products.filter((p) => p.approvalStatus !== 'approved').length
    const openOrders = orders.filter(
      (o) => !['delivered', 'completed', 'cancelled'].includes(o.status),
    ).length
    const completed = orders.filter((o) => ['delivered', 'completed'].includes(o.status))
    const grossSales = Number(completed.reduce((sum, o) => sum + o.subtotal, 0).toFixed(2))
    const netEarnings = Number((grossSales * 0.925).toFixed(2))
    return {
      ok: true,
      data: {
        activeProducts,
        draftOrPendingProducts,
        openOrders,
        completedOrders: completed.length,
        grossSales,
        netEarnings,
      },
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load seller overview.') }
  }
}

export async function updateOrderStatusAction(
  orderId: string,
  status: string,
  note?: string,
): Promise<MarketplaceResult<OrderView>> {
  try {
    const user = await requireRole(['seller', 'admin'])
    const allowed = [
      'placed',
      'confirmed',
      'preparing',
      'delivery-arranged',
      'out-for-delivery',
      'delivered',
      'completed',
      'cancelled',
    ]
    if (!allowed.includes(status)) throw new Error('Invalid order status.')
    const now = new Date().toISOString()

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data: existing, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single()
      if (error || !existing) throw new Error('Order not found.')

      const nextHistory = [
        ...(Array.isArray(existing.status_history) ? existing.status_history : []),
        {
          status,
          occurredAt: now,
          note: note?.trim() || `Updated by ${user.accountType}.`,
        },
      ]

      const { data: updated, error: updateErr } = await supabase
        .from('orders')
        .update({ status, status_history: nextHistory })
        .eq('id', orderId)
        .select('*')
        .single()
      if (updateErr || !updated) throw new Error(updateErr?.message || 'Unable to update order.')

      const { data: items } = await supabase.from('order_items').select('*').eq('order_id', orderId)
      return {
        ok: true,
        data: mapSupabaseOrder(
          updated as Record<string, unknown>,
          (items ?? []) as Array<Record<string, unknown>>,
        ),
      }
    }

    const store = getFallbackStore()
    const order = store.orders.get(orderId)
    if (!order) throw new Error('Order not found.')
    order.status = status
    order.statusHistory.push({
      status,
      occurredAt: now,
      note: note?.trim() || `Updated by ${user.accountType}.`,
    })
    store.orders.set(orderId, order)
    return { ok: true, data: fallbackOrderToView(order) }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to update order status.') }
  }
}

// -----------------------------------------------------------------------------
// Admin Workspace Actions
// -----------------------------------------------------------------------------
export async function getAdminDashboardAction(): Promise<MarketplaceResult<AdminDashboardView>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const [{ data: profiles }, { count: orderCount }, { data: products }, { data: tickets }] =
        await Promise.all([
          supabase.from('profiles').select('account_type, seller_status'),
          supabase.from('orders').select('*', { count: 'exact', head: true }),
          supabase.from('products').select('approval_status'),
          supabase.from('support_tickets').select('status'),
        ])

      const profs = profiles ?? []
      const prods = products ?? []
      const tks = tickets ?? []
      return {
        ok: true,
        data: {
          customers: profs.filter((p) => p.account_type === 'customer').length,
          sellers: profs.filter((p) => p.account_type === 'seller').length,
          orders: orderCount ?? 0,
          products: prods.length,
          pendingSellers: profs.filter(
            (p) => p.account_type === 'seller' && p.seller_status === 'pending',
          ).length,
          pendingProducts: prods.filter((p) => p.approval_status === 'pending').length,
          openTickets: tks.filter((t) => t.status === 'open' || t.status === 'in_review').length,
        },
      }
    }

    const store = getFallbackStore()
    const users = Array.from(store.users.values())
    const prods = Array.from(store.products.values())
    const tickets = Array.from(store.supportTickets.values())
    return {
      ok: true,
      data: {
        customers: users.filter((u) => u.accountType === 'customer').length,
        sellers: users.filter((u) => u.accountType === 'seller').length,
        orders: store.orders.size,
        products: prods.length,
        pendingSellers: users.filter(
          (u) => u.accountType === 'seller' && u.sellerStatus === 'pending',
        ).length,
        pendingProducts: prods.filter((p) => p.approvalStatus === 'pending').length,
        openTickets: tickets.filter((t) => t.status === 'open' || t.status === 'in_review').length,
      },
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load admin dashboard.') }
  }
}

export async function listAccountsAdminAction(): Promise<MarketplaceResult<AppUserView[]>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => ({
          id: String(row.id),
          fullName: String(row.full_name ?? ''),
          email: String(row.email ?? ''),
          accountType: row.account_type as AppUserView['accountType'],
          sellerStatus: row.seller_status as AppUserView['sellerStatus'],
          phone: row.phone ? String(row.phone) : undefined,
          businessName: row.business_name ? String(row.business_name) : undefined,
          province: row.province ? String(row.province) : undefined,
          isSuspended: Boolean(row.is_suspended),
        })),
      }
    }

    return {
      ok: true,
      data: Array.from(getFallbackStore().users.values()).map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        accountType: u.accountType,
        sellerStatus: u.sellerStatus,
        phone: u.phone,
        businessName: u.businessName,
        province: u.province,
        isSuspended: u.isSuspended,
      })),
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load accounts.') }
  }
}

export async function reviewSellerApplicationAction(
  userId: string,
  sellerStatus: 'approved' | 'rejected' | 'suspended' | 'pending',
  reason?: string,
): Promise<MarketplaceResult<boolean>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase
        .from('profiles')
        .update({
          seller_status: sellerStatus,
          seller_rejection_reason: reason?.trim() || null,
        })
        .eq('id', userId)
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    const store = getFallbackStore()
    const user = store.users.get(userId)
    if (!user) throw new Error('Seller account not found.')
    user.sellerStatus = sellerStatus
    user.sellerRejectionReason = reason?.trim() || undefined
    store.users.set(userId, user)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to review seller application.') }
  }
}

export async function updateAccountStatusAction(
  userId: string,
  isSuspended: boolean,
): Promise<MarketplaceResult<boolean>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase
        .from('profiles')
        .update({ is_suspended: isSuspended })
        .eq('id', userId)
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    const store = getFallbackStore()
    const user = store.users.get(userId)
    if (!user) throw new Error('Account not found.')
    user.isSuspended = isSuspended
    store.users.set(userId, user)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to update account status.') }
  }
}

export async function listProductSubmissionsAction(): Promise<
  MarketplaceResult<CatalogProductView[]>
> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => mapSupabaseProduct(row as Record<string, unknown>)),
      }
    }

    const list = Array.from(getFallbackStore().products.values()).filter((p) => p.sellerId !== null)
    return { ok: true, data: list }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load product submissions.') }
  }
}

export async function reviewProductSubmissionAction(
  productId: number,
  approvalStatus: 'approved' | 'changes_requested' | 'rejected',
  reviewNote?: string,
): Promise<MarketplaceResult<boolean>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase
        .from('products')
        .update({
          approval_status: approvalStatus,
          review_note: reviewNote?.trim() || null,
          is_active: approvalStatus === 'approved',
        })
        .eq('id', productId)
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    const store = getFallbackStore()
    const prod = store.products.get(productId)
    if (!prod) throw new Error('Product not found.')
    prod.approvalStatus = approvalStatus
    prod.reviewNote = reviewNote?.trim() || undefined
    prod.isActive = approvalStatus === 'approved'
    store.products.set(productId, prod)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to review product submission.') }
  }
}

export async function listSupportTicketsAction(): Promise<MarketplaceResult<SupportTicketView[]>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return {
        ok: true,
        data: (data ?? []).map((row) => ({
          id: String(row.id),
          orderNumber: row.order_number ? String(row.order_number) : undefined,
          subject: String(row.subject),
          message: String(row.message),
          ticketType: String(row.ticket_type),
          status: row.status as SupportTicketView['status'],
          resolutionNote: row.resolution_note ? String(row.resolution_note) : undefined,
          createdAt: String(row.created_at),
        })),
      }
    }

    return {
      ok: true,
      data: Array.from(getFallbackStore().supportTickets.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to load support tickets.') }
  }
}

export async function resolveSupportTicketAction(
  ticketId: string,
  status: 'resolved' | 'rejected' | 'in_review',
  resolutionNote?: string,
): Promise<MarketplaceResult<boolean>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase
        .from('support_tickets')
        .update({ status, resolution_note: resolutionNote?.trim() || null })
        .eq('id', ticketId)
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    const store = getFallbackStore()
    const ticket = store.supportTickets.get(ticketId)
    if (!ticket) throw new Error('Ticket not found.')
    ticket.status = status
    ticket.resolutionNote = resolutionNote?.trim() || undefined
    store.supportTickets.set(ticketId, ticket)
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to update ticket.') }
  }
}

export async function saveDeliveryZoneAction(input: {
  name: string
  coveredDistricts: string
  feeUsd: number
  freeOverUsd?: number | null
}): Promise<MarketplaceResult<DeliveryZoneView>> {
  try {
    await requireRole(['admin'])
    if (input.name.trim().length < 2 || input.coveredDistricts.trim().length < 3) {
      throw new Error('Enter area name and covered districts.')
    }
    const code = input.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { data, error } = await supabase
        .from('delivery_zones')
        .upsert(
          {
            code,
            name: input.name.trim(),
            covered_districts: input.coveredDistricts.trim(),
            fee_usd: Number(input.feeUsd.toFixed(2)),
            free_over_usd:
              input.freeOverUsd !== undefined && input.freeOverUsd !== null
                ? Number(input.freeOverUsd.toFixed(2))
                : null,
            is_active: true,
          },
          { onConflict: 'code' },
        )
        .select('*')
        .single()
      if (error || !data) throw new Error(error?.message || 'Unable to save delivery zone.')
      return {
        ok: true,
        data: {
          id: String(data.id),
          code: String(data.code),
          name: String(data.name),
          coveredDistricts: String(data.covered_districts),
          feeUsd: Number(data.fee_usd),
          freeOverUsd:
            data.free_over_usd !== null && data.free_over_usd !== undefined
              ? Number(data.free_over_usd)
              : null,
          isActive: Boolean(data.is_active),
        },
      }
    }

    const zone: StoredDeliveryZone = {
      id: `zone-${code}`,
      code,
      name: input.name.trim(),
      coveredDistricts: input.coveredDistricts.trim(),
      feeUsd: Number(input.feeUsd.toFixed(2)),
      freeOverUsd: input.freeOverUsd ?? null,
      isActive: true,
    }
    getFallbackStore().deliveryZones.set(code, zone)
    return { ok: true, data: zone }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to save delivery area.') }
  }
}

export async function deleteDeliveryZoneAction(zoneId: string): Promise<MarketplaceResult<boolean>> {
  try {
    await requireRole(['admin'])
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient()
      const { error } = await supabase.from('delivery_zones').delete().eq('id', zoneId)
      if (error) throw new Error(error.message)
      return { ok: true, data: true }
    }

    const store = getFallbackStore()
    for (const [code, z] of store.deliveryZones.entries()) {
      if (z.id === zoneId) store.deliveryZones.delete(code)
    }
    return { ok: true, data: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error, 'Unable to remove delivery area.') }
  }
}
