import bcrypt from 'bcryptjs'
import {
  getMemoryStore,
  UserRecord,
  ShopRecord,
  ProductRecord,
  CategoryRecord,
  StockLogRecord,
  OrderRecord,
  OrderItemRecord,
  ReviewRecord,
  PromotionRecord,
  PayoutRecord,
  NotificationRecord,
} from '../lib/store'
import { signToken } from '../middleware/auth'

export class FarmerService {
  private store = getMemoryStore()

  // --------------------------------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------------------------------
  async login(email: string, password: string) {
    const user = Array.from(this.store.users.values()).find(
      (u) => u.email.toLowerCase() === email.toLowerCase().trim()
    )

    if (!user) {
      throw new Error('Invalid email or password.')
    }

    if (user.role !== 'FARMER') {
      throw new Error('Access denied. This account does not have FARMER role access.')
    }

    const isMatch = bcrypt.compareSync(password, user.password)
    if (!isMatch) {
      throw new Error('Invalid email or password.')
    }

    let shop = Array.from(this.store.shops.values()).find((s) => s.userId === user.id)
    if (!shop) {
      // Auto-create a shop for the farmer if not already present
      shop = {
        id: `shop-${Date.now()}`,
        userId: user.id,
        name: `${user.fullName}'s Farm Fresh`,
        phone: user.phone || '+855 12 000 000',
        address: 'Cambodia Agri Hub',
        isOpen: true,
        autoAccept: false,
        prepTimeMinutes: 25,
        deliveryRadiusKm: 15,
        commissionRate: 10,
        openingHours: {
          monday: { open: '06:00', close: '19:00', closed: false },
          tuesday: { open: '06:00', close: '19:00', closed: false },
          wednesday: { open: '06:00', close: '19:00', closed: false },
          thursday: { open: '06:00', close: '19:00', closed: false },
          friday: { open: '06:00', close: '19:00', closed: false },
          saturday: { open: '06:00', close: '20:00', closed: false },
          sunday: { open: '06:00', close: '20:00', closed: false },
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      this.store.shops.set(shop.id, shop)
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      shopId: shop.id,
    })

    const { password: _, ...userWithoutPassword } = user
    return { token, user: userWithoutPassword, shop }
  }

  async register(data: {
    email: string
    password: string
    fullName: string
    phone?: string
    shopName: string
    shopAddress?: string
  }) {
    const existing = Array.from(this.store.users.values()).find(
      (u) => u.email.toLowerCase() === data.email.toLowerCase().trim()
    )
    if (existing) {
      throw new Error('An account with this email already exists.')
    }

    if (!data.password || data.password.length < 6) {
      throw new Error('Password must be at least 6 characters long.')
    }

    const passwordHash = bcrypt.hashSync(data.password, 10)
    const userId = `farmer-${Date.now()}`
    const shopId = `shop-${Date.now()}`
    const now = new Date()

    const user: UserRecord = {
      id: userId,
      email: data.email.toLowerCase().trim(),
      password: passwordHash,
      fullName: data.fullName.trim(),
      phone: data.phone || null,
      role: 'FARMER',
      createdAt: now,
      updatedAt: now,
    }
    this.store.users.set(user.id, user)

    const shop: ShopRecord = {
      id: shopId,
      userId: user.id,
      name: data.shopName.trim(),
      phone: data.phone || '+855 12 000 000',
      address: data.shopAddress || 'Phnom Penh & Provinces',
      isOpen: true,
      autoAccept: false,
      prepTimeMinutes: 20,
      deliveryRadiusKm: 12,
      commissionRate: 10,
      openingHours: {
        monday: { open: '06:00', close: '19:00', closed: false },
        tuesday: { open: '06:00', close: '19:00', closed: false },
        wednesday: { open: '06:00', close: '19:00', closed: false },
        thursday: { open: '06:00', close: '19:00', closed: false },
        friday: { open: '06:00', close: '19:00', closed: false },
        saturday: { open: '06:00', close: '20:00', closed: false },
        sunday: { open: '06:00', close: '20:00', closed: false },
      },
      createdAt: now,
      updatedAt: now,
    }
    this.store.shops.set(shop.id, shop)

    // Seed default categories
    const cat1: CategoryRecord = {
      id: `cat-${Date.now()}-1`,
      shopId,
      name: 'Fresh Poultry',
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    }
    const cat2: CategoryRecord = {
      id: `cat-${Date.now()}-2`,
      shopId,
      name: 'Red Meat & Beef',
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    }
    this.store.categories.set(cat1.id, cat1)
    this.store.categories.set(cat2.id, cat2)

    // Seed welcome notification
    this.createNotification(
      shopId,
      'SYSTEM',
      'Welcome to Meatigo Vendor Hub!',
      'Your shop is now set up. Add your first products to start accepting customer orders.',
      '/farmer/products'
    )

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      shopId: shop.id,
    })

    const { password: _, ...userWithoutPassword } = user
    return { token, user: userWithoutPassword, shop }
  }

  async getMe(userId: string) {
    const user = this.store.users.get(userId)
    if (!user) throw new Error('User not found.')

    const shop = Array.from(this.store.shops.values()).find((s) => s.userId === user.id)
    const { password: _, ...userWithoutPassword } = user
    return { user: userWithoutPassword, shop }
  }

  async changePassword(userId: string, currentPass: string, newPass: string) {
    const user = this.store.users.get(userId)
    if (!user) throw new Error('User not found.')

    const isMatch = bcrypt.compareSync(currentPass, user.password)
    if (!isMatch) throw new Error('Current password does not match.')

    if (!newPass || newPass.length < 6) {
      throw new Error('New password must be at least 6 characters.')
    }

    user.password = bcrypt.hashSync(newPass, 10)
    user.updatedAt = new Date()
    return { success: true, message: 'Password updated successfully.' }
  }

  // --------------------------------------------------------------------------
  // DASHBOARD
  // --------------------------------------------------------------------------
  async getDashboard(shopId: string, rangeDays: number = 7) {
    const shop = this.store.shops.get(shopId)
    if (!shop) throw new Error('Shop not found.')

    const allOrders = Array.from(this.store.orders.values()).filter((o) => o.shopId === shopId)
    const allProducts = Array.from(this.store.products.values()).filter((p) => p.shopId === shopId)
    const allReviews = Array.from(this.store.reviews.values()).filter((r) => r.shopId === shopId)

    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()

    // 1. KPI Today's Revenue (Completed or active orders placed today)
    const todayOrders = allOrders.filter((o) => new Date(o.createdAt).getTime() >= startOfToday)
    const todayRevenue = todayOrders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0)

    // 2. New Orders count
    const newOrdersCount = allOrders.filter((o) => o.status === 'NEW').length

    // 3. Orders in progress (PREPARING or READY)
    const inProgressCount = allOrders.filter(
      (o) => o.status === 'PREPARING' || o.status === 'READY'
    ).length

    // 4. Average Rating
    const avgRating =
      allReviews.length > 0
        ? Number(
            (
              allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
            ).toFixed(1)
          )
        : 5.0

    // 5. Sales Chart Data for 7 or 30 days
    const chartData: Array<{ date: string; displayDate: string; revenue: number; orders: number }> =
      []
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000)
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      const dayEnd = dayStart + 86400000
      const dateStr = d.toISOString().split('T')[0]
      const displayDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

      const dayOrders = allOrders.filter((o) => {
        const t = new Date(o.createdAt).getTime()
        return t >= dayStart && t < dayEnd && o.status !== 'CANCELLED'
      })

      const revenue = Number(dayOrders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2))
      chartData.push({
        date: dateStr,
        displayDate,
        revenue,
        orders: dayOrders.length,
      })
    }

    // 6. Best-Selling Products (based on completed orders)
    const productSalesMap = new Map<string, { product: ProductRecord; unitsSold: number; totalSales: number }>()
    for (const p of allProducts) {
      productSalesMap.set(p.id, { product: p, unitsSold: 0, totalSales: 0 })
    }

    for (const o of allOrders) {
      if (o.status === 'CANCELLED') continue
      for (const item of o.items || []) {
        if (item.productId && productSalesMap.has(item.productId)) {
          const entry = productSalesMap.get(item.productId)!
          entry.unitsSold += item.quantity
          entry.totalSales += item.lineTotal
        }
      }
    }

    const bestSellers = Array.from(productSalesMap.values())
      .filter((e) => e.unitsSold > 0)
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 5)
      .map((e) => ({
        id: e.product.id,
        name: e.product.name,
        price: e.product.price,
        unit: e.product.unit,
        imageUrl: e.product.imageUrl,
        unitsSold: e.unitsSold,
        totalSales: Number(e.totalSales.toFixed(2)),
        stockQty: e.product.stockQty,
      }))

    // 7. Low-Stock Alerts
    const lowStockAlerts = allProducts
      .filter((p) => p.stockQty <= p.lowStockThreshold)
      .map((p) => ({
        id: p.id,
        name: p.name,
        stockQty: p.stockQty,
        threshold: p.lowStockThreshold,
        unit: p.unit,
        price: p.price,
        imageUrl: p.imageUrl,
        isOutOfStock: p.stockQty <= 0,
      }))

    // 8. Live "New Orders" widget
    const liveNewOrders = allOrders
      .filter((o) => o.status === 'NEW')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10)

    return {
      kpi: {
        todayRevenue: Number(todayRevenue.toFixed(2)),
        newOrdersCount,
        inProgressCount,
        avgRating,
        totalOrdersCount: allOrders.length,
        totalReviewsCount: allReviews.length,
      },
      chartData,
      bestSellers,
      lowStockAlerts,
      liveNewOrders,
      shop: {
        id: shop.id,
        name: shop.name,
        isOpen: shop.isOpen,
        autoAccept: shop.autoAccept,
      },
    }
  }

  // --------------------------------------------------------------------------
  // ORDERS
  // --------------------------------------------------------------------------
  async getOrders(
    shopId: string,
    filters: {
      status?: string
      search?: string
      dateFrom?: string
      dateTo?: string
      page?: number
      limit?: number
    }
  ) {
    const allShopOrders = Array.from(this.store.orders.values())
      .filter((o) => o.shopId === shopId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    // Counts for tabs
    const counts = {
      ALL: allShopOrders.length,
      NEW: allShopOrders.filter((o) => o.status === 'NEW').length,
      PREPARING: allShopOrders.filter((o) => o.status === 'PREPARING').length,
      READY: allShopOrders.filter((o) => o.status === 'READY').length,
      COMPLETED: allShopOrders.filter((o) => o.status === 'COMPLETED').length,
      CANCELLED: allShopOrders.filter((o) => o.status === 'CANCELLED').length,
    }

    let filtered = allShopOrders

    if (filters.status && filters.status !== 'ALL') {
      filtered = filtered.filter((o) => o.status === filters.status)
    }

    if (filters.search) {
      const q = filters.search.toLowerCase().trim()
      filtered = filtered.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q)
      )
    }

    if (filters.dateFrom) {
      const fromTime = new Date(filters.dateFrom).getTime()
      filtered = filtered.filter((o) => new Date(o.createdAt).getTime() >= fromTime)
    }

    if (filters.dateTo) {
      const toTime = new Date(filters.dateTo).getTime() + 86400000
      filtered = filtered.filter((o) => new Date(o.createdAt).getTime() <= toTime)
    }

    const page = filters.page || 1
    const limit = filters.limit || 15
    const total = filtered.length
    const totalPages = Math.ceil(total / limit) || 1
    const paginated = filtered.slice((page - 1) * limit, page * limit)

    return {
      orders: paginated,
      counts,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    }
  }

  async getOrderById(shopId: string, orderId: string) {
    const order = this.store.orders.get(orderId)
    if (!order || order.shopId !== shopId) {
      throw new Error('Order not found.')
    }
    return order
  }

  async updateOrderStatus(
    shopId: string,
    orderId: string,
    data: {
      status: 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED'
      rejectionReason?: string
      note?: string
      userId?: string
    }
  ) {
    const order = this.store.orders.get(orderId)
    if (!order || order.shopId !== shopId) {
      throw new Error('Order not found.')
    }

    const previousStatus = order.status
    const targetStatus = data.status

    // Status transition validation
    if (targetStatus === 'CANCELLED' && !data.rejectionReason) {
      throw new Error('A rejection reason is required when cancelling or rejecting an order.')
    }

    // Accepting order (NEW -> PREPARING) automatically deducts inventory
    if (previousStatus === 'NEW' && targetStatus === 'PREPARING') {
      for (const item of order.items || []) {
        if (item.productId) {
          const product = this.store.products.get(item.productId)
          if (product && product.shopId === shopId) {
            const prevQty = product.stockQty
            const newQty = Math.max(0, prevQty - item.quantity)
            product.stockQty = newQty
            product.updatedAt = new Date()

            // Record stock log
            const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
            const stockLog: StockLogRecord = {
              id: logId,
              productId: product.id,
              shopId,
              userId: data.userId || null,
              changeQty: -item.quantity,
              previousQty: prevQty,
              newQty,
              reason: 'ORDER_FULFILLMENT',
              note: `Order ${order.orderNumber} accepted (${item.quantity} ${product.unit})`,
              createdAt: new Date(),
            }
            this.store.stockLogs.unshift(stockLog)

            // Alert if below threshold
            if (newQty <= product.lowStockThreshold) {
              this.createNotification(
                shopId,
                'LOW_STOCK',
                'Low Stock Alert',
                `${product.name} has only ${newQty} ${product.unit} remaining (threshold: ${product.lowStockThreshold}).`,
                '/farmer/inventory'
              )
            }
          }
        }
      }
    }

    order.status = targetStatus
    if (data.rejectionReason) {
      order.rejectionReason = data.rejectionReason
    }

    // Append to status history
    order.statusHistory.push({
      status: targetStatus,
      occurredAt: new Date().toISOString(),
      note: data.note || (targetStatus === 'CANCELLED' ? data.rejectionReason : `Status updated to ${targetStatus}`),
    })
    order.updatedAt = new Date()

    // Create notification for milestone statuses
    if (targetStatus === 'COMPLETED') {
      this.createNotification(
        shopId,
        'ORDER_COMPLETED',
        'Order Completed!',
        `Order ${order.orderNumber} from ${order.customerName} has been completed (+$${order.totalAmount.toFixed(2)}).`,
        `/farmer/orders?status=COMPLETED`
      )
    }

    return order
  }

  // --------------------------------------------------------------------------
  // PRODUCTS
  // --------------------------------------------------------------------------
  async getProducts(
    shopId: string,
    filters: {
      categoryId?: string
      search?: string
      isAvailable?: boolean
      page?: number
      limit?: number
    }
  ) {
    let products = Array.from(this.store.products.values())
      .filter((p) => p.shopId === shopId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    if (filters.categoryId && filters.categoryId !== 'ALL') {
      products = products.filter((p) => p.categoryId === filters.categoryId)
    }

    if (filters.search) {
      const q = filters.search.toLowerCase().trim()
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q))
      )
    }

    if (filters.isAvailable !== undefined) {
      products = products.filter((p) => p.isAvailable === filters.isAvailable)
    }

    const page = filters.page || 1
    const limit = filters.limit || 12
    const total = products.length
    const totalPages = Math.ceil(total / limit) || 1
    const paginated = products.slice((page - 1) * limit, page * limit)

    // Map category names
    const enriched = paginated.map((p) => {
      const cat = this.store.categories.get(p.categoryId)
      return {
        ...p,
        categoryName: cat ? cat.name : 'General',
      }
    })

    return {
      products: enriched,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    }
  }

  async createProduct(
    shopId: string,
    data: {
      name: string
      categoryId: string
      price: number
      unit: string
      description?: string
      imageUrl?: string
      stockQty: number
      lowStockThreshold?: number
      isAvailable?: boolean
      userId?: string
    }
  ) {
    if (!data.name || !data.categoryId || data.price === undefined || !data.unit) {
      throw new Error('Name, category, price, and unit are required.')
    }

    const productId = `prod-${Date.now()}`
    const now = new Date()

    const product: ProductRecord = {
      id: productId,
      shopId,
      categoryId: data.categoryId,
      name: data.name.trim(),
      description: data.description || '',
      price: Number(data.price),
      unit: data.unit.trim(),
      imageUrl: data.imageUrl || '/categories/poultry.jpg',
      stockQty: Math.max(0, Number(data.stockQty || 0)),
      lowStockThreshold: Number(data.lowStockThreshold ?? 5),
      isAvailable: data.isAvailable !== false,
      createdAt: now,
      updatedAt: now,
    }
    this.store.products.set(product.id, product)

    // Record initial stock log
    if (product.stockQty > 0) {
      const stockLog: StockLogRecord = {
        id: `log-${Date.now()}`,
        productId: product.id,
        shopId,
        userId: data.userId || null,
        changeQty: product.stockQty,
        previousQty: 0,
        newQty: product.stockQty,
        reason: 'RESTOCK',
        note: 'Initial product batch intake',
        createdAt: now,
      }
      this.store.stockLogs.unshift(stockLog)
    }

    return product
  }

  async updateProduct(
    shopId: string,
    productId: string,
    data: {
      name?: string
      categoryId?: string
      price?: number
      unit?: string
      description?: string
      imageUrl?: string
      stockQty?: number
      lowStockThreshold?: number
      isAvailable?: boolean
    }
  ) {
    const product = this.store.products.get(productId)
    if (!product || product.shopId !== shopId) {
      throw new Error('Product not found.')
    }

    if (data.name !== undefined) product.name = data.name.trim()
    if (data.categoryId !== undefined) product.categoryId = data.categoryId
    if (data.price !== undefined) product.price = Number(data.price)
    if (data.unit !== undefined) product.unit = data.unit.trim()
    if (data.description !== undefined) product.description = data.description
    if (data.imageUrl !== undefined) product.imageUrl = data.imageUrl
    if (data.stockQty !== undefined) product.stockQty = Math.max(0, Number(data.stockQty))
    if (data.lowStockThreshold !== undefined)
      product.lowStockThreshold = Number(data.lowStockThreshold)
    if (data.isAvailable !== undefined) product.isAvailable = data.isAvailable

    product.updatedAt = new Date()
    return product
  }

  async toggleProductAvailability(shopId: string, productId: string) {
    const product = this.store.products.get(productId)
    if (!product || product.shopId !== shopId) {
      throw new Error('Product not found.')
    }
    product.isAvailable = !product.isAvailable
    product.updatedAt = new Date()
    return product
  }

  async deleteProduct(shopId: string, productId: string) {
    const product = this.store.products.get(productId)
    if (!product || product.shopId !== shopId) {
      throw new Error('Product not found.')
    }

    this.store.products.delete(productId)
    return { success: true, message: 'Product deleted successfully.' }
  }

  // --------------------------------------------------------------------------
  // INVENTORY
  // --------------------------------------------------------------------------
  async getInventory(shopId: string) {
    const products = Array.from(this.store.products.values())
      .filter((p) => p.shopId === shopId)
      .sort((a, b) => a.name.localeCompare(b.name))

    const items = products.map((p) => {
      const cat = this.store.categories.get(p.categoryId)
      let status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' = 'IN_STOCK'
      if (p.stockQty <= 0) {
        status = 'OUT_OF_STOCK'
      } else if (p.stockQty <= p.lowStockThreshold) {
        status = 'LOW_STOCK'
      }

      // Max capacity proxy for progress bar calculation
      const safeMax = Math.max(p.stockQty, p.lowStockThreshold * 3, 20)
      const stockPercentage = Math.min(100, Math.round((p.stockQty / safeMax) * 100))

      return {
        id: p.id,
        name: p.name,
        categoryName: cat ? cat.name : 'General',
        price: p.price,
        unit: p.unit,
        imageUrl: p.imageUrl,
        stockQty: p.stockQty,
        lowStockThreshold: p.lowStockThreshold,
        status,
        stockPercentage,
        isAvailable: p.isAvailable,
        updatedAt: p.updatedAt,
      }
    })

    const summary = {
      totalProducts: items.length,
      inStockCount: items.filter((i) => i.status === 'IN_STOCK').length,
      lowStockCount: items.filter((i) => i.status === 'LOW_STOCK').length,
      outOfStockCount: items.filter((i) => i.status === 'OUT_OF_STOCK').length,
    }

    return { items, summary }
  }

  async adjustStock(
    shopId: string,
    productId: string,
    data: {
      changeQty?: number
      setQty?: number
      reason: string
      note?: string
      lowStockThreshold?: number
      userId?: string
    }
  ) {
    const product = this.store.products.get(productId)
    if (!product || product.shopId !== shopId) {
      throw new Error('Product not found.')
    }

    const previousQty = product.stockQty
    let newQty = previousQty

    if (data.setQty !== undefined) {
      newQty = Math.max(0, Number(data.setQty))
    } else if (data.changeQty !== undefined) {
      newQty = Math.max(0, previousQty + Number(data.changeQty))
    }

    const diff = newQty - previousQty
    product.stockQty = newQty

    if (data.lowStockThreshold !== undefined) {
      product.lowStockThreshold = Math.max(1, Number(data.lowStockThreshold))
    }
    product.updatedAt = new Date()

    // Add stock log
    const log: StockLogRecord = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      productId: product.id,
      shopId,
      userId: data.userId || null,
      changeQty: diff,
      previousQty,
      newQty,
      reason: data.reason || 'MANUAL_ADJUSTMENT',
      note: data.note || null,
      createdAt: new Date(),
    }
    this.store.stockLogs.unshift(log)

    // Notify if low stock
    if (newQty <= product.lowStockThreshold) {
      this.createNotification(
        shopId,
        'LOW_STOCK',
        'Low Stock Alert',
        `${product.name} is now at ${newQty} ${product.unit} (threshold: ${product.lowStockThreshold}).`,
        '/farmer/inventory'
      )
    }

    return { product, log }
  }

  async getStockLogs(shopId: string, limit: number = 50) {
    const logs = this.store.stockLogs
      .filter((l) => l.shopId === shopId)
      .slice(0, limit)

    const enriched = logs.map((l) => {
      const prod = this.store.products.get(l.productId)
      return {
        ...l,
        productName: prod ? prod.name : 'Unknown Product',
        unit: prod ? prod.unit : 'unit',
      }
    })

    return enriched
  }

  // --------------------------------------------------------------------------
  // EARNINGS
  // --------------------------------------------------------------------------
  async getEarnings(shopId: string, timeframe: 'day' | 'week' | 'month' = 'day') {
    const shop = this.store.shops.get(shopId)
    if (!shop) throw new Error('Shop not found.')

    const allOrders = Array.from(this.store.orders.values()).filter(
      (o) => o.shopId === shopId && o.status === 'COMPLETED'
    )
    const payouts = Array.from(this.store.payouts.values())
      .filter((p) => p.shopId === shopId)
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime())

    const grossSales = Number(allOrders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2))
    const commissionRate = shop.commissionRate || 10
    const platformCommission = Number(((grossSales * commissionRate) / 100).toFixed(2))
    const netEarnings = Number((grossSales - platformCommission).toFixed(2))

    const paidPayouts = payouts
      .filter((p) => p.status === 'PAID')
      .reduce((sum, p) => sum + p.amount, 0)
    const pendingPayouts = payouts
      .filter((p) => p.status === 'PENDING')
      .reduce((sum, p) => sum + p.amount, 0)

    const availableBalance = Number(
      Math.max(0, netEarnings - paidPayouts - pendingPayouts).toFixed(2)
    )

    // Chart series breakdown
    const now = new Date()
    const chartSeries: Array<{ label: string; gross: number; net: number; ordersCount: number }> =
      []

    if (timeframe === 'day') {
      // Last 7 days
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000)
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
        const dayEnd = dayStart + 86400000
        const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' })

        const matching = allOrders.filter((o) => {
          const t = new Date(o.createdAt).getTime()
          return t >= dayStart && t < dayEnd
        })
        const gross = matching.reduce((sum, o) => sum + o.totalAmount, 0)
        const net = gross * (1 - commissionRate / 100)
        chartSeries.push({
          label,
          gross: Number(gross.toFixed(2)),
          net: Number(net.toFixed(2)),
          ordersCount: matching.length,
        })
      }
    } else if (timeframe === 'week') {
      // Last 4 weeks
      for (let i = 3; i >= 0; i--) {
        const start = new Date(now.getTime() - (i + 1) * 7 * 86400000).getTime()
        const end = new Date(now.getTime() - i * 7 * 86400000).getTime()
        const label = `Week ${4 - i}`

        const matching = allOrders.filter((o) => {
          const t = new Date(o.createdAt).getTime()
          return t >= start && t < end
        })
        const gross = matching.reduce((sum, o) => sum + o.totalAmount, 0)
        const net = gross * (1 - commissionRate / 100)
        chartSeries.push({
          label,
          gross: Number(gross.toFixed(2)),
          net: Number(net.toFixed(2)),
          ordersCount: matching.length,
        })
      }
    } else {
      // Last 6 months
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const monthStart = d.getTime()
        const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()
        const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })

        const matching = allOrders.filter((o) => {
          const t = new Date(o.createdAt).getTime()
          return t >= monthStart && t < monthEnd
        })
        const gross = matching.reduce((sum, o) => sum + o.totalAmount, 0)
        const net = gross * (1 - commissionRate / 100)
        chartSeries.push({
          label,
          gross: Number(gross.toFixed(2)),
          net: Number(net.toFixed(2)),
          ordersCount: matching.length,
        })
      }
    }

    return {
      metrics: {
        grossSales,
        commissionRate,
        platformCommission,
        netEarnings,
        paidPayouts: Number(paidPayouts.toFixed(2)),
        pendingPayouts: Number(pendingPayouts.toFixed(2)),
        availableBalance,
        completedOrdersCount: allOrders.length,
      },
      chartSeries,
      payouts,
    }
  }

  async requestPayout(
    shopId: string,
    data: {
      amount: number
      bankName: string
      accountNumber: string
      accountName: string
      note?: string
    }
  ) {
    const earnings = await this.getEarnings(shopId)
    const amount = Number(data.amount)

    if (isNaN(amount) || amount <= 0) {
      throw new Error('Please enter a valid payout amount greater than $0.')
    }

    if (amount > earnings.metrics.availableBalance) {
      throw new Error(
        `Requested amount ($${amount.toFixed(2)}) exceeds available balance ($${earnings.metrics.availableBalance.toFixed(2)}).`
      )
    }

    if (!data.bankName || !data.accountNumber || !data.accountName) {
      throw new Error('Bank name, account number, and account holder name are required.')
    }

    const payout: PayoutRecord = {
      id: `pay-${Date.now()}`,
      shopId,
      amount,
      status: 'PENDING',
      bankName: data.bankName.trim(),
      accountNumber: data.accountNumber.trim(),
      accountName: data.accountName.trim(),
      note: data.note || null,
      requestedAt: new Date(),
      processedAt: null,
    }
    this.store.payouts.set(payout.id, payout)

    this.createNotification(
      shopId,
      'PAYOUT_REQUESTED',
      'Payout Request Submitted',
      `Your payout request for $${amount.toFixed(2)} to ${payout.bankName} (${payout.accountNumber}) is pending platform review.`,
      '/farmer/earnings'
    )

    return payout
  }

  async exportEarningsCsv(shopId: string) {
    const shop = this.store.shops.get(shopId)
    const commissionRate = shop?.commissionRate || 10
    const orders = Array.from(this.store.orders.values())
      .filter((o) => o.shopId === shopId && o.status === 'COMPLETED')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    const rows = [
      ['Order ID', 'Date', 'Customer', 'Items', 'Gross ($)', `Commission (${commissionRate}%) ($)`, 'Net ($)', 'Payment'],
    ]

    for (const o of orders) {
      const gross = o.totalAmount
      const comm = (gross * commissionRate) / 100
      const net = gross - comm
      const itemsList = (o.items || []).map((i) => `${i.productName} x${i.quantity}`).join('; ')
      rows.push([
        o.orderNumber,
        new Date(o.createdAt).toLocaleDateString(),
        `"${o.customerName.replace(/"/g, '""')}"`,
        `"${itemsList.replace(/"/g, '""')}"`,
        gross.toFixed(2),
        comm.toFixed(2),
        net.toFixed(2),
        o.paymentMethod,
      ])
    }

    return rows.map((r) => r.join(',')).join('\n')
  }

  // --------------------------------------------------------------------------
  // REVIEWS
  // --------------------------------------------------------------------------
  async getReviews(
    shopId: string,
    filters: {
      rating?: number
      filterReplied?: 'all' | 'replied' | 'unreplied'
    }
  ) {
    let reviews = Array.from(this.store.reviews.values())
      .filter((r) => r.shopId === shopId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    const totalReviews = reviews.length
    const avgScore =
      totalReviews > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1))
        : 5.0

    const distribution = {
      5: reviews.filter((r) => r.rating === 5).length,
      4: reviews.filter((r) => r.rating === 4).length,
      3: reviews.filter((r) => r.rating === 3).length,
      2: reviews.filter((r) => r.rating === 2).length,
      1: reviews.filter((r) => r.rating === 1).length,
    }

    if (filters.rating) {
      reviews = reviews.filter((r) => r.rating === Number(filters.rating))
    }

    if (filters.filterReplied === 'replied') {
      reviews = reviews.filter((r) => Boolean(r.reply))
    } else if (filters.filterReplied === 'unreplied') {
      reviews = reviews.filter((r) => !r.reply)
    }

    const enriched = reviews.map((r) => {
      const prod = r.productId ? this.store.products.get(r.productId) : null
      return {
        ...r,
        productName: prod ? prod.name : 'Farm Order',
        productImage: prod ? prod.imageUrl : null,
      }
    })

    return {
      reviews: enriched,
      stats: {
        totalReviews,
        avgScore,
        distribution,
        unrepliedCount: reviews.filter((r) => !r.reply).length,
      },
    }
  }

  async replyReview(shopId: string, reviewId: string, replyText: string) {
    const review = this.store.reviews.get(reviewId)
    if (!review || review.shopId !== shopId) {
      throw new Error('Review not found.')
    }

    review.reply = replyText.trim()
    review.repliedAt = new Date()
    review.updatedAt = new Date()

    return review
  }

  // --------------------------------------------------------------------------
  // PROMOTIONS
  // --------------------------------------------------------------------------
  async getPromotions(shopId: string) {
    return Array.from(this.store.promotions.values())
      .filter((p) => p.shopId === shopId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async createPromotion(
    shopId: string,
    data: {
      code: string
      description?: string
      discountType: 'PERCENTAGE' | 'FIXED'
      discountValue: number
      minOrderAmount?: number
      maxDiscount?: number
      usageLimit?: number
      startDate?: string
      endDate?: string
      isActive?: boolean
    }
  ) {
    const code = data.code.toUpperCase().trim()
    const existing = Array.from(this.store.promotions.values()).find(
      (p) => p.shopId === shopId && p.code === code
    )
    if (existing) {
      throw new Error(`Promo code "${code}" already exists for this shop.`)
    }

    const promo: PromotionRecord = {
      id: `promo-${Date.now()}`,
      shopId,
      code,
      description: data.description || '',
      discountType: data.discountType || 'PERCENTAGE',
      discountValue: Number(data.discountValue),
      minOrderAmount: Number(data.minOrderAmount || 0),
      maxDiscount: data.maxDiscount ? Number(data.maxDiscount) : null,
      usageLimit: data.usageLimit ? Number(data.usageLimit) : null,
      usedCount: 0,
      isActive: data.isActive !== false,
      startDate: data.startDate ? new Date(data.startDate) : null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    this.store.promotions.set(promo.id, promo)
    return promo
  }

  async updatePromotion(
    shopId: string,
    promoId: string,
    data: Partial<{
      code: string
      description: string
      discountType: 'PERCENTAGE' | 'FIXED'
      discountValue: number
      minOrderAmount: number
      maxDiscount: number | null
      usageLimit: number | null
      startDate: string | null
      endDate: string | null
      isActive: boolean
    }>
  ) {
    const promo = this.store.promotions.get(promoId)
    if (!promo || promo.shopId !== shopId) {
      throw new Error('Promotion not found.')
    }

    if (data.code !== undefined) promo.code = data.code.toUpperCase().trim()
    if (data.description !== undefined) promo.description = data.description
    if (data.discountType !== undefined) promo.discountType = data.discountType
    if (data.discountValue !== undefined) promo.discountValue = Number(data.discountValue)
    if (data.minOrderAmount !== undefined) promo.minOrderAmount = Number(data.minOrderAmount)
    if (data.maxDiscount !== undefined)
      promo.maxDiscount = data.maxDiscount ? Number(data.maxDiscount) : null
    if (data.usageLimit !== undefined)
      promo.usageLimit = data.usageLimit ? Number(data.usageLimit) : null
    if (data.startDate !== undefined)
      promo.startDate = data.startDate ? new Date(data.startDate) : null
    if (data.endDate !== undefined)
      promo.endDate = data.endDate ? new Date(data.endDate) : null
    if (data.isActive !== undefined) promo.isActive = data.isActive

    promo.updatedAt = new Date()
    return promo
  }

  async togglePromotion(shopId: string, promoId: string) {
    const promo = this.store.promotions.get(promoId)
    if (!promo || promo.shopId !== shopId) {
      throw new Error('Promotion not found.')
    }
    promo.isActive = !promo.isActive
    promo.updatedAt = new Date()
    return promo
  }

  async deletePromotion(shopId: string, promoId: string) {
    const promo = this.store.promotions.get(promoId)
    if (!promo || promo.shopId !== shopId) {
      throw new Error('Promotion not found.')
    }
    this.store.promotions.delete(promoId)
    return { success: true, message: 'Promotion deleted successfully.' }
  }

  // --------------------------------------------------------------------------
  // SHOP SETTINGS
  // --------------------------------------------------------------------------
  async getShopSettings(shopId: string) {
    const shop = this.store.shops.get(shopId)
    if (!shop) throw new Error('Shop not found.')
    return shop
  }

  async updateShopSettings(
    shopId: string,
    data: {
      name?: string
      phone?: string
      address?: string
      description?: string
      logo?: string
      coverImage?: string
      prepTimeMinutes?: number
      deliveryRadiusKm?: number
      autoAccept?: boolean
      isOpen?: boolean
      openingHours?: Record<string, { open: string; close: string; closed: boolean }>
    }
  ) {
    const shop = this.store.shops.get(shopId)
    if (!shop) throw new Error('Shop not found.')

    if (data.name !== undefined) shop.name = data.name.trim()
    if (data.phone !== undefined) shop.phone = data.phone.trim()
    if (data.address !== undefined) shop.address = data.address.trim()
    if (data.description !== undefined) shop.description = data.description
    if (data.logo !== undefined) shop.logo = data.logo
    if (data.coverImage !== undefined) shop.coverImage = data.coverImage
    if (data.prepTimeMinutes !== undefined) shop.prepTimeMinutes = Number(data.prepTimeMinutes)
    if (data.deliveryRadiusKm !== undefined) shop.deliveryRadiusKm = Number(data.deliveryRadiusKm)
    if (data.autoAccept !== undefined) shop.autoAccept = Boolean(data.autoAccept)
    if (data.isOpen !== undefined) shop.isOpen = Boolean(data.isOpen)
    if (data.openingHours !== undefined) shop.openingHours = data.openingHours

    shop.updatedAt = new Date()
    return shop
  }

  async toggleMasterOpen(shopId: string) {
    const shop = this.store.shops.get(shopId)
    if (!shop) throw new Error('Shop not found.')

    shop.isOpen = !shop.isOpen
    shop.updatedAt = new Date()

    this.createNotification(
      shopId,
      'SHOP_STATUS',
      shop.isOpen ? 'Shop is Now OPEN' : 'Shop is Now CLOSED',
      shop.isOpen
        ? 'Your shop is open and live! Customers can place new orders.'
        : 'Your shop is closed. Customers cannot place new orders until you reopen.',
      '/farmer/settings'
    )

    return shop
  }

  // --------------------------------------------------------------------------
  // NOTIFICATIONS
  // --------------------------------------------------------------------------
  async getNotifications(shopId: string) {
    const notifs = Array.from(this.store.notifications.values())
      .filter((n) => n.shopId === shopId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    const unreadCount = notifs.filter((n) => !n.isRead).length
    return { notifications: notifs, unreadCount }
  }

  async markNotificationRead(shopId: string, notifId: string) {
    const notif = this.store.notifications.get(notifId)
    if (!notif || notif.shopId !== shopId) {
      throw new Error('Notification not found.')
    }
    notif.isRead = true
    return notif
  }

  async markAllNotificationsRead(shopId: string) {
    for (const notif of this.store.notifications.values()) {
      if (notif.shopId === shopId) {
        notif.isRead = true
      }
    }
    return { success: true }
  }

  private createNotification(
    shopId: string,
    type: string,
    title: string,
    message: string,
    link?: string
  ) {
    const notif: NotificationRecord = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      shopId,
      type,
      title,
      message,
      link: link || null,
      isRead: false,
      createdAt: new Date(),
    }
    this.store.notifications.set(notif.id, notif)
  }

  // --------------------------------------------------------------------------
  // CATEGORIES
  // --------------------------------------------------------------------------
  async getCategories(shopId: string) {
    return Array.from(this.store.categories.values())
      .filter((c) => c.shopId === shopId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
  }

  async createCategory(shopId: string, name: string) {
    const cat: CategoryRecord = {
      id: `cat-${Date.now()}`,
      shopId,
      name: name.trim(),
      sortOrder: this.store.categories.size + 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    this.store.categories.set(cat.id, cat)
    return cat
  }
}

export const farmerService = new FarmerService()
