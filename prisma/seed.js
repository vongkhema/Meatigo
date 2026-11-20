import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting Farmer marketplace seed...')

  // Clean up any existing records
  await prisma.notification.deleteMany()
  await prisma.payout.deleteMany()
  await prisma.promotion.deleteMany()
  await prisma.review.deleteMany()
  await prisma.orderItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.stockLog.deleteMany()
  await prisma.product.deleteMany()
  await prisma.category.deleteMany()
  await prisma.shop.deleteMany()
  await prisma.user.deleteMany({ where: { email: 'farmer@meatigo.kh' } })

  // 1. Create Farmer User
  const passwordHash = await bcrypt.hash('farmer123!', 10)
  const farmer = await prisma.user.create({
    data: {
      email: 'farmer@meatigo.kh',
      password: passwordHash,
      fullName: 'Sophea Pich (Mondulkiri Farm)',
      phone: '+855 12 345 678',
      role: 'FARMER',
    },
  })
  console.log(`👤 Created farmer account: ${farmer.email}`)

  // 2. Create Farmer Shop
  const shop = await prisma.shop.create({
    data: {
      userId: farmer.id,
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
    },
  })
  console.log(`🏪 Created shop: ${shop.name}`)

  // 3. Create Categories
  const catBeef = await prisma.category.create({
    data: { shopId: shop.id, name: 'Grass-Fed Beef', sortOrder: 1 },
  })
  const catPoultry = await prisma.category.create({
    data: { shopId: shop.id, name: 'Free-Range Poultry', sortOrder: 2 },
  })
  const catSeafood = await prisma.category.create({
    data: { shopId: shop.id, name: 'Wild Catch Seafood', sortOrder: 3 },
  })
  const catPork = await prisma.category.create({
    data: { shopId: shop.id, name: 'Heritage Pork', sortOrder: 4 },
  })

  // 4. Create Products
  const productsData = [
    {
      categoryId: catBeef.id,
      name: 'Mondulkiri Ribeye Steak (Grass-Fed)',
      description: 'Marbled, pasture-raised highland ribeye cut thick. Vacuum sealed fresh daily.',
      price: 24.5,
      unit: 'kg',
      imageUrl: '/imports/l-intro-1686588353.jpg',
      stockQty: 18,
      lowStockThreshold: 5,
      isAvailable: true,
    },
    {
      categoryId: catBeef.id,
      name: 'Prime Beef Tenderloin Fillet',
      description: 'Ultra-tender center-cut tenderloin, aged 14 days in our Sen Monorom cold house.',
      price: 32.0,
      unit: 'kg',
      imageUrl: '/imports/meats-by-linz-header-meat.jpg',
      stockQty: 4, // low stock!
      lowStockThreshold: 6,
      isAvailable: true,
    },
    {
      categoryId: catBeef.id,
      name: 'Highland Ground Beef (80/20 Lean)',
      description: 'Freshly minced highland beef chuck and brisket. Perfect for smash burgers and bolognese.',
      price: 13.5,
      unit: 'kg',
      imageUrl: '/imports/raw-materials.png',
      stockQty: 25,
      lowStockThreshold: 8,
      isAvailable: true,
    },
    {
      categoryId: catPoultry.id,
      name: 'Whole Pasture-Raised Organic Chicken',
      description: 'Free-range roaming chicken raised without growth hormones or routine antibiotics. 1.2–1.5kg.',
      price: 11.0,
      unit: 'item',
      imageUrl: '/categories/poultry.jpg',
      stockQty: 12,
      lowStockThreshold: 5,
      isAvailable: true,
    },
    {
      categoryId: catPoultry.id,
      name: 'Kampot Pepper Marinated Duck Breast',
      description: 'Tender free-range duck breast infused with authentic crushed black Kampot peppercorns.',
      price: 16.5,
      unit: 'pack',
      imageUrl: '/categories/duck.png',
      stockQty: 3, // low stock!
      lowStockThreshold: 5,
      isAvailable: true,
    },
    {
      categoryId: catSeafood.id,
      name: 'Kep Catch Tiger Prawns (U-15 Grade)',
      description: 'Wild-caught daily by local coastal fishers. Flash-chilled and graded within 2 hours.',
      price: 21.0,
      unit: 'kg',
      imageUrl: '/imports/images-1.jpg',
      stockQty: 15,
      lowStockThreshold: 6,
      isAvailable: true,
    },
    {
      categoryId: catSeafood.id,
      name: 'Live Blue Swimmer Crabs (1 Dozen)',
      description: 'Sweet, full-meat ocean blue swimmer crabs from the Gulf of Thailand coastal waters.',
      price: 18.0,
      unit: 'pack',
      imageUrl: '/imports/1-dozen-live-blue-crabs-1.jpg',
      stockQty: 8,
      lowStockThreshold: 4,
      isAvailable: true,
    },
    {
      categoryId: catPork.id,
      name: 'Heritage Kurobuta Pork Belly Slices',
      description: 'Evenly stratified pork belly, pre-sliced for samgyeopsal or slow charcoal roasting.',
      price: 14.5,
      unit: 'kg',
      imageUrl: '/imports/shutterstock_1065173729-scaled.jpg',
      stockQty: 20,
      lowStockThreshold: 5,
      isAvailable: true,
    },
  ]

  const createdProducts = []
  for (const item of productsData) {
    const p = await prisma.product.create({
      data: {
        shopId: shop.id,
        ...item,
      },
    })
    createdProducts.push(p)

    // Initial stock log
    await prisma.stockLog.create({
      data: {
        shopId: shop.id,
        productId: p.id,
        userId: farmer.id,
        changeQty: p.stockQty,
        previousQty: 0,
        newQty: p.stockQty,
        reason: 'INITIAL_STOCK',
        note: 'Seeded initial shop inventory balance.',
      },
    })
  }
  console.log(`📦 Seeded ${createdProducts.length} products with stock logs`)

  // 5. Create Orders (Realistic statuses: NEW, PREPARING, READY, COMPLETED, CANCELLED)
  const ribeye = createdProducts[0]
  const tenderloin = createdProducts[1]
  const chicken = createdProducts[3]
  const prawns = createdProducts[5]

  // Order 1: NEW (requires farmer Accept / Reject)
  const o1 = await prisma.order.create({
    data: {
      orderNumber: 'FP-8921-NEW',
      shopId: shop.id,
      customerName: 'Chenda Vong',
      customerPhone: '+855 92 111 222',
      customerAddress: 'Villa 14, St 310, Boeung Keng Kang 1, Phnom Penh',
      deliveryArea: 'BKK1, Phnom Penh',
      deliverySlot: 'Today 11:30–12:30',
      notes: 'Please cut ribeye in 2 equal thickness steaks. Ring bell on arrival.',
      subtotal: 60.0,
      deliveryFee: 3.0,
      commissionFee: 4.5, // 7.5%
      totalAmount: 63.0,
      status: 'NEW',
      paymentMethod: 'ABA',
      statusHistory: [
        { status: 'NEW', occurredAt: new Date().toISOString(), note: 'Order placed by customer.' },
      ],
      items: {
        create: [
          {
            productId: ribeye.id,
            productName: ribeye.name,
            unitPrice: ribeye.price,
            quantity: 2,
            lineTotal: 49.0,
          },
          {
            productId: chicken.id,
            productName: chicken.name,
            unitPrice: chicken.price,
            quantity: 1,
            lineTotal: 11.0,
          },
        ],
      },
    },
  })

  // Order 2: PREPARING (accepted, currently in butchery / packing)
  const o2 = await prisma.order.create({
    data: {
      orderNumber: 'FP-8919-PREP',
      shopId: shop.id,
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
        { status: 'NEW', occurredAt: new Date(Date.now() - 30 * 60000).toISOString(), note: 'Customer checkout.' },
        { status: 'PREPARING', occurredAt: new Date(Date.now() - 15 * 60000).toISOString(), note: 'Farmer accepted and started packing.' },
      ],
      items: {
        create: [
          {
            productId: tenderloin.id,
            productName: tenderloin.name,
            unitPrice: tenderloin.price,
            quantity: 1,
            lineTotal: 32.0,
          },
          {
            productId: prawns.id,
            productName: prawns.name,
            unitPrice: prawns.price,
            quantity: 1,
            lineTotal: 21.0,
          },
        ],
      },
    },
  })

  // Order 3: READY (packaged, awaiting rider pickup)
  await prisma.order.create({
    data: {
      orderNumber: 'FP-8914-RDY',
      shopId: shop.id,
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
        { status: 'READY', occurredAt: new Date(Date.now() - 10 * 60000).toISOString(), note: 'Bag sealed and in insulated bag #3.' },
      ],
      items: {
        create: [
          {
            productId: prawns.id,
            productName: prawns.name,
            unitPrice: prawns.price,
            quantity: 2,
            lineTotal: 42.0,
          },
        ],
      },
    },
  })

  // Order 4: COMPLETED (delivered yesterday)
  await prisma.order.create({
    data: {
      orderNumber: 'FP-8870-CMP',
      shopId: shop.id,
      customerName: 'Sovann Seng',
      customerPhone: '+855 17 555 666',
      customerAddress: 'House 88, Street 57, BKK1, Phnom Penh',
      subtotal: 73.5,
      deliveryFee: 0.0, // free delivery over $75 total
      commissionFee: 5.51,
      totalAmount: 73.5,
      status: 'COMPLETED',
      paymentMethod: 'ABA',
      createdAt: new Date(Date.now() - 86400000), // yesterday
      statusHistory: [
        { status: 'NEW', occurredAt: new Date(Date.now() - 90000000).toISOString() },
        { status: 'PREPARING', occurredAt: new Date(Date.now() - 88000000).toISOString() },
        { status: 'READY', occurredAt: new Date(Date.now() - 87000000).toISOString() },
        { status: 'COMPLETED', occurredAt: new Date(Date.now() - 86000000).toISOString(), note: 'Delivered by rider Sokha.' },
      ],
      items: {
        create: [
          {
            productId: ribeye.id,
            productName: ribeye.name,
            unitPrice: ribeye.price,
            quantity: 3,
            lineTotal: 73.5,
          },
        ],
      },
    },
  })

  // Order 5: COMPLETED (delivered 3 days ago)
  await prisma.order.create({
    data: {
      orderNumber: 'FP-8750-CMP',
      shopId: shop.id,
      customerName: 'Alice Morgan',
      customerPhone: '+855 77 444 333',
      customerAddress: 'Tonle Bassac, Khan Chamkar Mon, Phnom Penh',
      subtotal: 96.0,
      deliveryFee: 0.0,
      commissionFee: 7.2,
      totalAmount: 96.0,
      status: 'COMPLETED',
      paymentMethod: 'ABA',
      createdAt: new Date(Date.now() - 3 * 86400000),
      items: {
        create: [
          {
            productId: tenderloin.id,
            productName: tenderloin.name,
            unitPrice: tenderloin.price,
            quantity: 3,
            lineTotal: 96.0,
          },
        ],
      },
    },
  })

  // Order 6: CANCELLED (out of stock)
  await prisma.order.create({
    data: {
      orderNumber: 'FP-8801-CAN',
      shopId: shop.id,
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
      createdAt: new Date(Date.now() - 2 * 86400000),
      items: {
        create: [
          {
            productId: tenderloin.id,
            productName: tenderloin.name,
            unitPrice: tenderloin.price,
            quantity: 1,
            lineTotal: 32.0,
          },
        ],
      },
    },
  })
  console.log('🛒 Seeded 6 realistic orders across all workflow statuses')

  // 6. Reviews
  await prisma.review.create({
    data: {
      shopId: shop.id,
      productId: ribeye.id,
      customerName: 'Chenda Vong',
      rating: 5,
      comment:
        'The Mondulkiri ribeye was exceptional! Beautiful grass-fed beef flavor, thick cuts, and cooked to perfection on cast iron. Fast delivery too.',
      reply: 'Thank you so much Chenda! Our cattle graze on the highland clover pastures in Sen Monorom. We appreciate your support!',
      repliedAt: new Date(Date.now() - 86400000),
      createdAt: new Date(Date.now() - 2 * 86400000),
    },
  })
  await prisma.review.create({
    data: {
      shopId: shop.id,
      productId: prawns.id,
      customerName: 'Sovann Seng',
      rating: 5,
      comment: 'Tiger prawns arrived super fresh and chilled with crushed ice. Jumbo size as advertised.',
      reply: null, // unreplied!
      createdAt: new Date(Date.now() - 43200000),
    },
  })
  await prisma.review.create({
    data: {
      shopId: shop.id,
      productId: tenderloin.id,
      customerName: 'Alice Morgan',
      rating: 4,
      comment: 'Very good tenderloin fillet. Would love if you offer pre-trimmed 200g portion packs in the future.',
      reply: null, // unreplied!
      createdAt: new Date(Date.now() - 172800000),
    },
  })
  console.log('⭐ Seeded customer reviews (replied & unreplied)')

  // 7. Promotions
  await prisma.promotion.create({
    data: {
      shopId: shop.id,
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
    },
  })
  await prisma.promotion.create({
    data: {
      shopId: shop.id,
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
    },
  })
  console.log('🏷️ Seeded active promotional vouchers')

  // 8. Payouts
  await prisma.payout.create({
    data: {
      shopId: shop.id,
      amount: 150.0,
      status: 'PAID',
      bankName: 'ABA Bank',
      accountNumber: '001 234 567',
      accountName: 'PICH SOPHEA',
      note: 'Weekly scheduled vendor settlement batch #W46',
      requestedAt: new Date(Date.now() - 10 * 86400000),
      processedAt: new Date(Date.now() - 8 * 86400000),
    },
  })
  await prisma.payout.create({
    data: {
      shopId: shop.id,
      amount: 85.0,
      status: 'PENDING',
      bankName: 'ABA Bank',
      accountNumber: '001 234 567',
      accountName: 'PICH SOPHEA',
      note: 'Requested by farmer via portal.',
      requestedAt: new Date(Date.now() - 86400000),
    },
  })
  console.log('💳 Seeded payouts history (Paid & Pending)')

  // 9. Notifications
  await prisma.notification.create({
    data: {
      shopId: shop.id,
      type: 'NEW_ORDER',
      title: 'New Order Received',
      message: 'Chenda Vong placed order FP-8921-NEW ($63.00). Please accept or reject.',
      link: '/farmer/orders?status=NEW',
      isRead: false,
    },
  })
  await prisma.notification.create({
    data: {
      shopId: shop.id,
      type: 'LOW_STOCK',
      title: 'Low Stock Alert',
      message: 'Prime Beef Tenderloin Fillet has only 4 kg remaining (threshold: 6).',
      link: '/farmer/inventory',
      isRead: false,
    },
  })
  await prisma.notification.create({
    data: {
      shopId: shop.id,
      type: 'REVIEW',
      title: 'New Customer Review',
      message: 'Sovann Seng left a 5-star review on Kep Catch Tiger Prawns.',
      link: '/farmer/reviews',
      isRead: true,
    },
  })
  console.log('🔔 Seeded notifications with unread badges')

  console.log('✅ Seed completed successfully!')
  console.log('----------------------------------------------------')
  console.log('🌾 Farmer Login Credentials:')
  console.log('   Email:    farmer@meatigo.kh')
  console.log('   Password: farmer123!')
  console.log('----------------------------------------------------')
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
