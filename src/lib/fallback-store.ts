import 'server-only'

import productsData from '@/app/(frontend)/products.json'
import farmsData from '@/app/(frontend)/farms.json'
import type { AppUserView } from '@/lib/auth-types'

export type StoredUser = AppUserView & {
  passwordHash: string
  passwordSalt: string
  sellerRejectionReason?: string
  createdAt: string
}

export type StoredProduct = {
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
  approvalStatus: 'draft' | 'pending' | 'approved' | 'changes_requested' | 'rejected'
  reviewNote?: string
  isActive: boolean
  createdAt: string
}

export type StoredOrder = {
  id: string
  orderNumber: string
  customerId: string
  items: Array<{
    productId: number
    productName: string
    sellerId?: string | null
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

export type StoredReview = {
  id: string
  productId: number
  authorId: string
  reviewerName: string
  rating: number
  title: string
  comment: string
  verifiedPurchase: boolean
  createdAt: string
}

export type StoredAddress = {
  id: string
  userId: string
  label: string
  recipientName: string
  phone: string
  deliveryArea: string
  streetAddress: string
  isDefault: boolean
  createdAt: string
}

export type StoredDeliveryZone = {
  id: string
  code: string
  name: string
  coveredDistricts: string
  feeUsd: number
  freeOverUsd?: number | null
  isActive: boolean
}

export type StoredSupportTicket = {
  id: string
  userId?: string | null
  userEmail?: string
  orderNumber?: string
  subject: string
  message: string
  ticketType: string
  status: 'open' | 'in_review' | 'resolved' | 'rejected'
  resolutionNote?: string
  createdAt: string
}

export type StoredContactMessage = {
  id: string
  firstName: string
  lastName: string
  email: string
  message: string
  createdAt: string
}

export type StoredMembership = {
  id: string
  userId?: string | null
  tier: string
  billingPeriod: 'month' | 'year'
  priceUsd: number
  fullName: string
  email: string
  phone: string
  address: string
  createdAt: string
}

interface FallbackDatabase {
  users: Map<string, StoredUser>
  products: Map<number, StoredProduct>
  orders: Map<string, StoredOrder>
  favorites: Map<string, Set<number>>
  reviews: Map<string, StoredReview>
  addresses: Map<string, StoredAddress>
  deliveryZones: Map<string, StoredDeliveryZone>
  supportTickets: Map<string, StoredSupportTicket>
  contactMessages: StoredContactMessage[]
  newsletterEmails: Set<string>
  memberships: StoredMembership[]
  nextProductId: number
}

const globalForStore = globalThis as unknown as {
  __meatigoFallbackStore?: FallbackDatabase
}

function createInitialStore(): FallbackDatabase {
  const productsMap = new Map<number, StoredProduct>()
  const now = new Date().toISOString()
  let maxId = 0

  for (const raw of productsData as Array<Record<string, unknown>>) {
    const id = Number(raw.id)
    if (id > maxId) maxId = id
    productsMap.set(id, {
      id,
      sellerId: null,
      name: String(raw.name ?? ''),
      category: String(raw.category ?? ''),
      group: String(raw.group ?? ''),
      price: Number(raw.price ?? 0),
      oldPrice: raw.oldPrice !== undefined ? Number(raw.oldPrice) : undefined,
      size: String(raw.size ?? 'Estimated 0.8–1.2kg'),
      stock: Boolean(raw.stock ?? true),
      stockQty: raw.stock ? 25 : 0,
      image: String(raw.image ?? '/placeholders/red-meat.svg'),
      description: String(raw.description ?? ''),
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      farm: String(raw.farm ?? 'Meatigo Producer'),
      location: String(raw.location ?? 'Phnom Penh'),
      province: String(raw.province ?? 'Phnom Penh'),
      sellerType: String(raw.sellerType ?? 'Livestock Farmer'),
      organic: Boolean(raw.organic),
      harvestDate: String(raw.harvestDate ?? ''),
      batch: String(raw.batch ?? ''),
      imported: Boolean(raw.imported),
      countryOfOrigin: raw.countryOfOrigin ? String(raw.countryOfOrigin) : undefined,
      condition: raw.condition ? String(raw.condition) : undefined,
      packingDate: raw.packingDate ? String(raw.packingDate) : undefined,
      bestBeforeDate: raw.bestBeforeDate ? String(raw.bestBeforeDate) : undefined,
      storageTemperature: raw.storageTemperature ? String(raw.storageTemperature) : undefined,
      supplierName: raw.supplierName ? String(raw.supplierName) : undefined,
      priceUnit: raw.priceUnit ? String(raw.priceUnit) : 'per kg',
      approvalStatus: 'approved',
      isActive: true,
      createdAt: now,
    })
  }

  const deliveryZones = new Map<string, StoredDeliveryZone>([
    [
      'central',
      {
        id: 'zone-central',
        code: 'central',
        name: 'Central Phnom Penh',
        coveredDistricts: 'Daun Penh, Chamkar Mon, 7 Makara, Tuol Kork, BKK',
        feeUsd: 3,
        freeOverUsd: 75,
        isActive: true,
      },
    ],
    [
      'outer',
      {
        id: 'zone-outer',
        code: 'outer',
        name: 'Outer Phnom Penh and Kandal',
        coveredDistricts: 'Sen Sok, Chbar Ampov, Meanchey, Russey Keo, Takhmao',
        feeUsd: 6,
        freeOverUsd: null,
        isActive: true,
      },
    ],
  ])

  return {
    users: new Map(),
    products: productsMap,
    orders: new Map(),
    favorites: new Map(),
    reviews: new Map(),
    addresses: new Map(),
    deliveryZones,
    supportTickets: new Map(),
    contactMessages: [],
    newsletterEmails: new Set(),
    memberships: [],
    nextProductId: maxId + 1,
  }
}

export function getFallbackStore(): FallbackDatabase {
  if (!globalForStore.__meatigoFallbackStore) {
    globalForStore.__meatigoFallbackStore = createInitialStore()
  }
  return globalForStore.__meatigoFallbackStore
}

export function getSeedFarms() {
  return farmsData
}
