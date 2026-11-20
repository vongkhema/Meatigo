import bcrypt from 'bcryptjs'
import { prisma } from './prisma'

export interface UserRecord {
  id: string
  email: string
  password: string
  fullName: string
  phone?: string | null
  role: 'FARMER' | 'ADMIN' | 'CUSTOMER'
  createdAt: Date
  updatedAt: Date
}

export interface ShopRecord {
  id: string
  userId: string
  name: string
  phone?: string | null
  address?: string | null
  logo?: string | null
  coverImage?: string | null
  description?: string | null
  isOpen: boolean
  autoAccept: boolean
  prepTimeMinutes: number
  deliveryRadiusKm: number
  commissionRate: number
  openingHours: Record<string, { open: string; close: string; closed: boolean }>
  createdAt: Date
  updatedAt: Date
}

export interface CategoryRecord {
  id: string
  shopId: string
  name: string
  sortOrder: number
  createdAt: Date
  updatedAt: Date
}

export interface ProductRecord {
  id: string
  shopId: string
  categoryId: string
  name: string
  description?: string | null
  price: number
  unit: string
  imageUrl?: string | null
  stockQty: number
  lowStockThreshold: number
  isAvailable: boolean
  createdAt: Date
  updatedAt: Date
}

export interface StockLogRecord {
  id: string
  productId: string
  shopId: string
  userId?: string | null
  changeQty: number
  previousQty: number
  newQty: number
  reason: string
  note?: string | null
  createdAt: Date
}

export interface OrderItemRecord {
  id: string
  orderId: string
  productId?: string | null
  productName: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface OrderRecord {
  id: string
  orderNumber: string
  shopId: string
  customerName: string
  customerPhone: string
  customerAddress: string
  deliveryArea?: string | null
  deliverySlot?: string | null
  notes?: string | null
  subtotal: number
  deliveryFee: number
  commissionFee: number
  totalAmount: number
  status: 'NEW' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED'
  rejectionReason?: string | null
  paymentMethod: string
  statusHistory: Array<{ status: string; occurredAt: string; note?: string }>
  createdAt: Date
  updatedAt: Date
  items?: OrderItemRecord[]
}

export interface ReviewRecord {
  id: string
  shopId: string
  productId?: string | null
  customerName: string
  rating: number
  comment: string
  reply?: string | null
  repliedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface PromotionRecord {
  id: string
  shopId: string
  code: string
  description?: string | null
  discountType: 'PERCENTAGE' | 'FIXED'
  discountValue: number
  minOrderAmount: number
  maxDiscount?: number | null
  usageLimit?: number | null
  usedCount: number
  isActive: boolean
  startDate?: Date | null
  endDate?: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface PayoutRecord {
  id: string
  shopId: string
  amount: number
  status: 'PENDING' | 'PAID' | 'REJECTED'
  bankName: string
  accountNumber: string
  accountName: string
  note?: string | null
  requestedAt: Date
  processedAt?: Date | null
}

export interface NotificationRecord {
  id: string
  shopId: string
  type: string
  title: string
  message: string
  link?: string | null
  isRead: boolean
  createdAt: Date
}

// In-Memory Fallback State (when live DB is not configured)
class MemoryDataStore {
  users: Map<string, UserRecord> = new Map()
  shops: Map<string, ShopRecord> = new Map()
  categories: Map<string, CategoryRecord> = new Map()
  products: Map<string, ProductRecord> = new Map()
  stockLogs: StockLogRecord[] = []
  orders: Map<string, OrderRecord> = new Map()
  orderItems: OrderItemRecord[] = []
  reviews: Map<string, ReviewRecord> = new Map()
  promotions: Map<string, PromotionRecord> = new Map()
  payouts: Map<string, PayoutRecord> = new Map()
  notifications: Map<string, NotificationRecord> = new Map()

  constructor() {
    this.seedDefaults()
  }

  private seedDefaults() {
    const farmerId = 'farmer-seed-001'
    const shopId = 'shop-seed-001'
    const now = new Date()

    // 1. Farmer user (password: farmer123!)
    const passwordHash = bcrypt.hashSync('farmer123!', 10)
    const farmer: UserRecord = {
      id: farmerId,
      email: 'farmer@meatigo.kh',
      password: passwordHash,
      fullName: 'Sophea Pich (Mondulkiri Farm)',
      phone: '+855 12 345 678',
      role: 'FARMER',
      createdAt: now,
      updatedAt: now,
    }
    this.users.set(farmer.id, farmer)

    // 2. Shop
    const shop: ShopRecord = {
      id: shopId,
      userId: farmerId,
      name: 'Mondulkiri Organic Highlands',
      phone: '+855 12 345 678',
      address: 'Phum Pou Lung, Sen Monorom, Mondulkiri & Depot at Street 240, Daun Penh, Phnom Penh',
      description:
        'Grass-fed highland beef, pastured heritage poultry, and cold-chain certified fresh cuts directly from our family eco-farm.',
      logo: '/brand/meatigo-icon.svg',
      coverImage: '/imports/meats-by-linz-header-meat.jpg',
      isOpen: true,
      autoAccept: false,
      prepTimeMinutes: 25,
      deliveryRadiusKm: 15.0,
      commissionRate: 0.075,
      openingHours: {
        mon: { open: '07:30', close: '20:00', closed: false },
        tue: { open: '07:30', close: '20:00', closed: false },
        wed: { open: '07:30', close: '20:00', closed: false },
        thu: { open: '07:30', close: '20:00', closed: false },
        fri: { open: '07:30', close: '21:00', closed: false },
        sat: { open: '07:30', close: '21:00', closed: false },
        sun: { open: '08:00', close: '18:00', closed: false },
      },
      createdAt: now,
      updatedAt: now,
    }
    this.shops.set(shop.id, shop)

    // 3. Categories
    const catBeef: CategoryRecord = { id: 'cat-1', shopId, name: 'Grass-Fed Beef', sortOrder: 1, createdAt: now, updatedAt: now }
    const catPoultry: CategoryRecord = { id: 'cat-2', shopId, name: 'Free-Range Poultry', sortOrder: 2, createdAt: now, updatedAt: now }
    const catSeafood: CategoryRecord = { id: 'cat-3', shopId, name: 'Wild Catch Seafood', sortOrder: 3, createdAt: now, updatedAt: now }
    const catPork: CategoryRecord = { id: 'cat-4', shopId, name: 'Heritage Pork', sortOrder: 4, createdAt: now, updatedAt: now }
    this.categories.set(catBeef.id, catBeef)
    this.categories.set(catPoultry.id, catPoultry)
    this.categories.set(catSeafood.id, catSeafood)
    this.categories.set(catPork.id, catPork)

    // 4. Products
    const prods: ProductRecord[] = [
      {
        id: 'prod-1',
        shopId,
        categoryId: catBeef.id,
        name: 'Mondulkiri Ribeye Steak (Grass-Fed)',
        description: 'Marbled, pasture-raised highland ribeye cut thick. Vacuum sealed fresh daily.',
        price: 24.5,
        unit: 'kg',
        imageUrl: '/imports/l-intro-1686588353.jpg',
        stockQty: 18,
        lowStockThreshold: 5,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-2',
        shopId,
        categoryId: catBeef.id,
        name: 'Prime Beef Tenderloin Fillet',
        description: 'Ultra-tender center-cut tenderloin, aged 14 days in our Sen Monorom cold house.',
        price: 32.0,
        unit: 'kg',
        imageUrl: '/imports/meats-by-linz-header-meat.jpg',
        stockQty: 4, // Low stock alert!
        lowStockThreshold: 6,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-3',
        shopId,
        categoryId: catBeef.id,
        name: 'Highland Ground Beef (80/20 Lean)',
        description: 'Freshly minced highland beef chuck and brisket. Perfect for smash burgers and bolognese.',
        price: 13.5,
        unit: 'kg',
        imageUrl: '/imports/raw-materials.png',
        stockQty: 25,
        lowStockThreshold: 8,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-4',
        shopId,
        categoryId: catPoultry.id,
        name: 'Whole Pasture-Raised Organic Chicken',
        description: 'Free-range roaming chicken raised without growth hormones or routine antibiotics. 1.2–1.5kg.',
        price: 11.0,
        unit: 'item',
        imageUrl: '/categories/poultry.jpg',
        stockQty: 12,
        lowStockThreshold: 5,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-5',
        shopId,
        categoryId: catPoultry.id,
        name: 'Kampot Pepper Marinated Duck Breast',
        description: 'Tender free-range duck breast infused with authentic crushed black Kampot peppercorns.',
        price: 16.5,
        unit: 'pack',
        imageUrl: '/categories/duck.png',
        stockQty: 3, // Low stock alert!
        lowStockThreshold: 5,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-6',
        shopId,
        categoryId: catSeafood.id,
        name: 'Kep Catch Tiger Prawns (U-15 Grade)',
        description: 'Wild-caught daily by local coastal fishers. Flash-chilled and graded within 2 hours.',
        price: 21.0,
        unit: 'kg',
        imageUrl: '/imports/images-1.jpg',
        stockQty: 15,
        lowStockThreshold: 6,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-7',
        shopId,
        categoryId: catSeafood.id,
        name: 'Live Blue Swimmer Crabs (1 Dozen)',
        description: 'Sweet, full-meat ocean blue swimmer crabs from the Gulf of Thailand coastal waters.',
        price: 18.0,
        unit: 'pack',
        imageUrl: '/imports/1-dozen-live-blue-crabs-1.jpg',
        stockQty: 8,
        lowStockThreshold: 4,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-8',
        shopId,
        categoryId: catPork.id,
        name: 'Heritage Kurobuta Pork Belly Slices',
        description: 'Evenly stratified pork belly, pre-sliced for samgyeopsal or slow charcoal roasting.',
        price: 14.5,
        unit: 'kg',
        imageUrl: '/imports/shutterstock_1065173729-scaled.jpg',
        stockQty: 20,
        lowStockThreshold: 5,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      },
    ]

    for (const p of prods) {
      this.products.set(p.id, p)
      this.stockLogs.push({
        id: `log-${p.id}-init`,
        productId: p.id,
        shopId,
        userId: farmerId,
        changeQty: p.stockQty,
        previousQty: 0,
        newQty: p.stockQty,
        reason: 'INITIAL_STOCK',
        note: 'Seeded initial inventory balance.',
        createdAt: new Date(Date.now() - 3 * 86400000),
      })
    }

    // 5. Orders
    const o1: OrderRecord = {
      id: 'ord-1',
      orderNumber: 'FP-8921-NEW',
      shopId,
      customerName: 'Chenda Vong',
      customerPhone: '+855 92 111 222',
      customerAddress: 'Villa 14, St 310, Boeung Keng Kang 1, Phnom Penh',
      deliveryArea: 'BKK1, Phnom Penh',
      deliverySlot: 'Today 11:30–12:30',
      notes: 'Please cut ribeye in 2 equal thickness steaks. Ring bell on arrival.',
      subtotal: 60.0,
      deliveryFee: 3.0,
      commissionFee: 4.5,
      totalAmount: 63.0,
      status: 'NEW',
      paymentMethod: 'ABA',
      statusHistory: [{ status: 'NEW', occurredAt: now.toISOString(), note: 'Customer checkout.' }],
      createdAt: now,
      updatedAt: now,
    }
    const o1Items: OrderItemRecord[] = [
      { id: 'item-1', orderId: o1.id, productId: 'prod-1', productName: 'Mondulkiri Ribeye Steak (Grass-Fed)', unitPrice: 24.5, quantity: 2, lineTotal: 49.0 },
      { id: 'item-2', orderId: o1.id, productId: 'prod-4', productName: 'Whole Pasture-Raised Organic Chicken', unitPrice: 11.0, quantity: 1, lineTotal: 11.0 },
    ]
    this.orders.set(o1.id, o1)
    this.orderItems.push(...o1Items)

    const o2: OrderRecord = {
      id: 'ord-2',
      orderNumber: 'FP-8919-PREP',
      shopId,
      customerName: 'Marcus Dupont',
      customerPhone: '+855 81 777 888',
      customerAddress: 'Apartment 4B, Samdach Pan Ave (St 214), Daun Penh',
      deliveryArea: 'Daun Penh, Phnom Penh',
      deliverySlot: 'Today 12:00–13:00',
      notes: 'Deliver with extra ice pack please.',
      subtotal: 53.0,
      deliveryFee: 3.0,
      commissionFee: 3.98,
      totalAmount: 56.0,
      status: 'PREPARING',
      paymentMethod: 'WING',
      statusHistory: [
        { status: 'NEW', occurredAt: new Date(Date.now() - 35 * 60000).toISOString() },
        { status: 'PREPARING', occurredAt: new Date(Date.now() - 15 * 60000).toISOString(), note: 'Farmer accepted and started butchering.' },
      ],
      createdAt: new Date(Date.now() - 35 * 60000),
      updatedAt: new Date(Date.now() - 15 * 60000),
    }
    const o2Items: OrderItemRecord[] = [
      { id: 'item-3', orderId: o2.id, productId: 'prod-2', productName: 'Prime Beef Tenderloin Fillet', unitPrice: 32.0, quantity: 1, lineTotal: 32.0 },
      { id: 'item-4', orderId: o2.id, productId: 'prod-6', productName: 'Kep Catch Tiger Prawns (U-15 Grade)', unitPrice: 21.0, quantity: 1, lineTotal: 21.0 },
    ]
    this.orders.set(o2.id, o2)
    this.orderItems.push(...o2Items)

    const o3: OrderRecord = {
      id: 'ord-3',
      orderNumber: 'FP-8914-RDY',
      shopId,
      customerName: 'Bopha Meas',
      customerPhone: '+855 10 999 000',
      customerAddress: 'Building C, Diamond Island (Koh Pich), Chamkar Mon',
      deliveryArea: 'Koh Pich, Phnom Penh',
      deliverySlot: 'Today 11:00–12:00',
      notes: 'Leave at front desk reception if rider arrives.',
      subtotal: 42.0,
      deliveryFee: 3.0,
      commissionFee: 3.15,
      totalAmount: 45.0,
      status: 'READY',
      paymentMethod: 'ABA',
      statusHistory: [
        { status: 'NEW', occurredAt: new Date(Date.now() - 90 * 60000).toISOString() },
        { status: 'PREPARING', occurredAt: new Date(Date.now() - 60 * 60000).toISOString() },
        { status: 'READY', occurredAt: new Date(Date.now() - 10 * 60000).toISOString(), note: 'Bag sealed and ready for courier.' },
      ],
      createdAt: new Date(Date.now() - 90 * 60000),
      updatedAt: new Date(Date.now() - 10 * 60000),
    }
    const o3Items: OrderItemRecord[] = [
      { id: 'item-5', orderId: o3.id, productId: 'prod-6', productName: 'Kep Catch Tiger Prawns (U-15 Grade)', unitPrice: 21.0, quantity: 2, lineTotal: 42.0 },
    ]
    this.orders.set(o3.id, o3)
    this.orderItems.push(...o3Items)

    const o4: OrderRecord = {
      id: 'ord-4',
      orderNumber: 'FP-8870-CMP',
      shopId,
      customerName: 'Sovann Seng',
      customerPhone: '+855 17 555 666',
      customerAddress: 'House 88, Street 57, BKK1, Phnom Penh',
      subtotal: 73.5,
      deliveryFee: 0.0,
      commissionFee: 5.51,
      totalAmount: 73.5,
      status: 'COMPLETED',
      paymentMethod: 'ABA',
      statusHistory: [
        { status: 'NEW', occurredAt: new Date(Date.now() - 90000000).toISOString() },
        { status: 'COMPLETED', occurredAt: new Date(Date.now() - 86000000).toISOString() },
      ],
      createdAt: new Date(Date.now() - 86400000),
      updatedAt: new Date(Date.now() - 86000000),
    }
    const o4Items: OrderItemRecord[] = [
      { id: 'item-6', orderId: o4.id, productId: 'prod-1', productName: 'Mondulkiri Ribeye Steak (Grass-Fed)', unitPrice: 24.5, quantity: 3, lineTotal: 73.5 },
    ]
    this.orders.set(o4.id, o4)
    this.orderItems.push(...o4Items)

    const o5: OrderRecord = {
      id: 'ord-5',
      orderNumber: 'FP-8750-CMP',
      shopId,
      customerName: 'Alice Morgan',
      customerPhone: '+855 77 444 333',
      customerAddress: 'Tonle Bassac, Khan Chamkar Mon, Phnom Penh',
      subtotal: 96.0,
      deliveryFee: 0.0,
      commissionFee: 7.2,
      totalAmount: 96.0,
      status: 'COMPLETED',
      paymentMethod: 'ABA',
      statusHistory: [{ status: 'COMPLETED', occurredAt: new Date(Date.now() - 3 * 86400000).toISOString() }],
      createdAt: new Date(Date.now() - 3 * 86400000),
      updatedAt: new Date(Date.now() - 3 * 86400000),
    }
    const o5Items: OrderItemRecord[] = [
      { id: 'item-7', orderId: o5.id, productId: 'prod-2', productName: 'Prime Beef Tenderloin Fillet', unitPrice: 32.0, quantity: 3, lineTotal: 96.0 },
    ]
    this.orders.set(o5.id, o5)
    this.orderItems.push(...o5Items)

    const o6: OrderRecord = {
      id: 'ord-6',
      orderNumber: 'FP-8801-CAN',
      shopId,
      customerName: 'David Kheng',
      customerPhone: '+855 12 888 999',
      customerAddress: 'Toul Kork, Phnom Penh',
      subtotal: 32.0,
      deliveryFee: 3.0,
      commissionFee: 2.4,
      totalAmount: 35.0,
      status: 'CANCELLED',
      rejectionReason: 'Cold storage unit batch sold out before synchronization.',
      paymentMethod: 'COD',
      statusHistory: [{ status: 'CANCELLED', occurredAt: new Date(Date.now() - 2 * 86400000).toISOString(), note: 'Declined: out of stock.' }],
      createdAt: new Date(Date.now() - 2 * 86400000),
      updatedAt: new Date(Date.now() - 2 * 86400000),
    }
    this.orders.set(o6.id, o6)

    // 6. Reviews
    const rev1: ReviewRecord = {
      id: 'rev-1',
      shopId,
      productId: 'prod-1',
      customerName: 'Chenda Vong',
      rating: 5,
      comment:
        'The Mondulkiri ribeye was exceptional! Beautiful grass-fed beef flavor, thick cuts, and cooked to perfection on cast iron. Fast delivery too.',
      reply: 'Thank you so much Chenda! Our cattle graze on the highland clover pastures in Sen Monorom. We appreciate your support!',
      repliedAt: new Date(Date.now() - 86400000),
      createdAt: new Date(Date.now() - 2 * 86400000),
      updatedAt: new Date(Date.now() - 86400000),
    }
    const rev2: ReviewRecord = {
      id: 'rev-2',
      shopId,
      productId: 'prod-6',
      customerName: 'Sovann Seng',
      rating: 5,
      comment: 'Tiger prawns arrived super fresh and chilled with crushed ice. Jumbo size as advertised.',
      reply: null, // unreplied
      createdAt: new Date(Date.now() - 43200000),
      updatedAt: new Date(Date.now() - 43200000),
    }
    const rev3: ReviewRecord = {
      id: 'rev-3',
      shopId,
      productId: 'prod-2',
      customerName: 'Alice Morgan',
      rating: 4,
      comment: 'Very good tenderloin fillet. Would love if you offer pre-trimmed 200g portion packs in the future.',
      reply: null, // unreplied
      createdAt: new Date(Date.now() - 172800000),
      updatedAt: new Date(Date.now() - 172800000),
    }
    this.reviews.set(rev1.id, rev1)
    this.reviews.set(rev2.id, rev2)
    this.reviews.set(rev3.id, rev3)

    // 7. Promotions
    const promo1: PromotionRecord = {
      id: 'promo-1',
      shopId,
      code: 'HIGHLAND10',
      description: '10% off for meat lovers on orders over $50',
      discountType: 'PERCENTAGE',
      discountValue: 10.0,
      minOrderAmount: 50.0,
      maxDiscount: 15.0,
      usageLimit: 100,
      usedCount: 14,
      isActive: true,
      startDate: new Date(Date.now() - 7 * 86400000),
      endDate: new Date(Date.now() + 30 * 86400000),
      createdAt: now,
      updatedAt: now,
    }
    const promo2: PromotionRecord = {
      id: 'promo-2',
      shopId,
      code: 'FRESH5',
      description: '$5 off fresh catch weekend orders',
      discountType: 'FIXED',
      discountValue: 5.0,
      minOrderAmount: 40.0,
      usageLimit: 50,
      usedCount: 22,
      isActive: true,
      startDate: new Date(Date.now() - 14 * 86400000),
      endDate: new Date(Date.now() + 14 * 86400000),
      createdAt: now,
      updatedAt: now,
    }
    this.promotions.set(promo1.id, promo1)
    this.promotions.set(promo2.id, promo2)

    // 8. Payouts
    const pay1: PayoutRecord = {
      id: 'pay-1',
      shopId,
      amount: 150.0,
      status: 'PAID',
      bankName: 'ABA Bank',
      accountNumber: '001 234 567',
      accountName: 'PICH SOPHEA',
      note: 'Weekly scheduled vendor settlement batch #W46',
      requestedAt: new Date(Date.now() - 10 * 86400000),
      processedAt: new Date(Date.now() - 8 * 86400000),
    }
    const pay2: PayoutRecord = {
      id: 'pay-2',
      shopId,
      amount: 85.0,
      status: 'PENDING',
      bankName: 'ABA Bank',
      accountNumber: '001 234 567',
      accountName: 'PICH SOPHEA',
      note: 'Requested by farmer via portal.',
      requestedAt: new Date(Date.now() - 86400000),
      processedAt: null,
    }
    this.payouts.set(pay1.id, pay1)
    this.payouts.set(pay2.id, pay2)

    // 9. Notifications
    const notif1: NotificationRecord = {
      id: 'notif-1',
      shopId,
      type: 'NEW_ORDER',
      title: 'New Order Received',
      message: 'Chenda Vong placed order FP-8921-NEW ($63.00). Please accept or reject.',
      link: '/farmer/orders?status=NEW',
      isRead: false,
      createdAt: now,
    }
    const notif2: NotificationRecord = {
      id: 'notif-2',
      shopId,
      type: 'LOW_STOCK',
      title: 'Low Stock Alert',
      message: 'Prime Beef Tenderloin Fillet has only 4 kg remaining (threshold: 6).',
      link: '/farmer/inventory',
      isRead: false,
      createdAt: new Date(Date.now() - 2 * 3600000),
    }
    const notif3: NotificationRecord = {
      id: 'notif-3',
      shopId,
      type: 'REVIEW',
      title: 'New Customer Review',
      message: 'Sovann Seng left a 5-star review on Kep Catch Tiger Prawns.',
      link: '/farmer/reviews',
      isRead: true,
      createdAt: new Date(Date.now() - 43200000),
    }
    this.notifications.set(notif1.id, notif1)
    this.notifications.set(notif2.id, notif2)
    this.notifications.set(notif3.id, notif3)
  }
}

// Global persistent instance for local dev
const globalStore = globalThis as unknown as {
  __meatigoFarmerStore?: MemoryDataStore
}

export function getMemoryStore(): MemoryDataStore {
  if (!globalStore.__meatigoFarmerStore) {
    globalStore.__meatigoFarmerStore = new MemoryDataStore()
  }
  return globalStore.__meatigoFarmerStore
}

export function isDbConnected(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('postgres'))
}
