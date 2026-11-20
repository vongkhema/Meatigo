import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '../../../../../server/middleware/auth'
import { farmerService } from '../../../../../server/services/farmer.service'
import { getMemoryStore } from '../../../../../server/lib/store'

function extractAuth(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null
  }
  const token = authHeader.split(' ')[1]
  const decoded = verifyToken(token)
  if (!decoded) return null

  if (!decoded.shopId) {
    const store = getMemoryStore()
    const shop = Array.from(store.shops.values()).find((s) => s.userId === decoded.userId)
    if (shop) {
      decoded.shopId = shop.id
    }
  }

  return decoded
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await params
    const path = slug.join('/')
    const url = new URL(req.url)

    // Auth verification for protected routes
    const auth = extractAuth(req)
    if (!auth && path !== 'health') {
      return NextResponse.json(
        { success: false, error: 'Authentication required. Please log in.' },
        { status: 401 }
      )
    }

    if (auth && auth.role !== 'FARMER') {
      return NextResponse.json(
        { success: false, error: 'Access denied. Only registered farmers may access this portal.' },
        { status: 403 }
      )
    }

    const shopId = auth?.shopId || ''

    // Route dispatch
    if (path === 'auth/me') {
      const data = await farmerService.getMe(auth!.userId)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'dashboard') {
      const days = Number(url.searchParams.get('days') || 7)
      const data = await farmerService.getDashboard(shopId, days)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'orders') {
      const status = url.searchParams.get('status') || undefined
      const search = url.searchParams.get('search') || undefined
      const dateFrom = url.searchParams.get('dateFrom') || undefined
      const dateTo = url.searchParams.get('dateTo') || undefined
      const page = Number(url.searchParams.get('page') || 1)
      const limit = Number(url.searchParams.get('limit') || 15)

      const data = await farmerService.getOrders(shopId, {
        status,
        search,
        dateFrom,
        dateTo,
        page,
        limit,
      })
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'orders' && slug.length === 2) {
      const order = await farmerService.getOrderById(shopId, slug[1])
      return NextResponse.json({ success: true, data: order })
    }

    if (path === 'products') {
      const categoryId = url.searchParams.get('categoryId') || undefined
      const search = url.searchParams.get('search') || undefined
      const isAvailable = url.searchParams.has('isAvailable')
        ? url.searchParams.get('isAvailable') === 'true'
        : undefined
      const page = Number(url.searchParams.get('page') || 1)
      const limit = Number(url.searchParams.get('limit') || 12)

      const data = await farmerService.getProducts(shopId, {
        categoryId,
        search,
        isAvailable,
        page,
        limit,
      })
      return NextResponse.json({ success: true, data })
    }

    if (path === 'categories') {
      const data = await farmerService.getCategories(shopId)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'inventory') {
      const data = await farmerService.getInventory(shopId)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'inventory/logs') {
      const data = await farmerService.getStockLogs(shopId)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'earnings') {
      const timeframe = (url.searchParams.get('timeframe') as 'day' | 'week' | 'month') || 'day'
      const data = await farmerService.getEarnings(shopId, timeframe)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'earnings/export') {
      const csv = await farmerService.exportEarningsCsv(shopId)
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="meatigo-earnings-${Date.now()}.csv"`,
        },
      })
    }

    if (path === 'reviews') {
      const rating = url.searchParams.has('rating')
        ? Number(url.searchParams.get('rating'))
        : undefined
      const filterReplied =
        (url.searchParams.get('filterReplied') as 'all' | 'replied' | 'unreplied') || 'all'
      const data = await farmerService.getReviews(shopId, { rating, filterReplied })
      return NextResponse.json({ success: true, data })
    }

    if (path === 'promotions') {
      const data = await farmerService.getPromotions(shopId)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'settings') {
      const data = await farmerService.getShopSettings(shopId)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'notifications') {
      const data = await farmerService.getNotifications(shopId)
      return NextResponse.json({ success: true, data })
    }

    return NextResponse.json({ success: false, error: `Route not found: GET /${path}` }, { status: 404 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 400 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await params
    const path = slug.join('/')
    const body = await req.json().catch(() => ({}))

    // Public auth routes
    if (path === 'auth/login') {
      const { email, password } = body
      if (!email || !password) {
        return NextResponse.json(
          { success: false, error: 'Email and password are required.' },
          { status: 400 }
        )
      }
      const data = await farmerService.login(email, password)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'auth/register') {
      const { email, password, fullName, phone, shopName, shopAddress } = body
      if (!email || !password || !fullName || !shopName) {
        return NextResponse.json(
          { success: false, error: 'Email, password, full name, and shop name are required.' },
          { status: 400 }
        )
      }
      const data = await farmerService.register({
        email,
        password,
        fullName,
        phone,
        shopName,
        shopAddress,
      })
      return NextResponse.json({ success: true, data }, { status: 201 })
    }

    // Protected routes
    const auth = extractAuth(req)
    if (!auth) {
      return NextResponse.json(
        { success: false, error: 'Authentication required. Please log in.' },
        { status: 401 }
      )
    }

    if (auth.role !== 'FARMER') {
      return NextResponse.json(
        { success: false, error: 'Access denied. Only registered farmers may access this portal.' },
        { status: 403 }
      )
    }

    const shopId = auth.shopId || ''

    if (path === 'auth/change-password') {
      const { currentPassword, newPassword } = body
      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          { success: false, error: 'Both current password and new password are required.' },
          { status: 400 }
        )
      }
      const data = await farmerService.changePassword(auth.userId, currentPassword, newPassword)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'products') {
      const data = await farmerService.createProduct(shopId, {
        ...body,
        userId: auth.userId,
      })
      return NextResponse.json({ success: true, data }, { status: 201 })
    }

    if (path === 'categories') {
      const data = await farmerService.createCategory(shopId, body.name)
      return NextResponse.json({ success: true, data }, { status: 201 })
    }

    if (slug[0] === 'inventory' && slug[1] === 'adjust' && slug.length === 3) {
      const productId = slug[2]
      const data = await farmerService.adjustStock(shopId, productId, {
        ...body,
        userId: auth.userId,
      })
      return NextResponse.json({ success: true, data })
    }

    if (path === 'earnings/payout') {
      const data = await farmerService.requestPayout(shopId, body)
      return NextResponse.json({ success: true, data }, { status: 201 })
    }

    if (slug[0] === 'reviews' && slug[2] === 'reply' && slug.length === 3) {
      const reviewId = slug[1]
      const data = await farmerService.replyReview(shopId, reviewId, body.reply)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'promotions') {
      const data = await farmerService.createPromotion(shopId, body)
      return NextResponse.json({ success: true, data }, { status: 201 })
    }

    if (path === 'notifications/mark-all-read') {
      const data = await farmerService.markAllNotificationsRead(shopId)
      return NextResponse.json({ success: true, data })
    }

    return NextResponse.json({ success: false, error: `Route not found: POST /${path}` }, { status: 404 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 400 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await params
    const path = slug.join('/')
    const body = await req.json().catch(() => ({}))

    const auth = extractAuth(req)
    if (!auth || auth.role !== 'FARMER') {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }
    const shopId = auth.shopId || ''

    if (slug[0] === 'products' && slug.length === 2) {
      const productId = slug[1]
      const data = await farmerService.updateProduct(shopId, productId, body)
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'promotions' && slug.length === 2) {
      const promoId = slug[1]
      const data = await farmerService.updatePromotion(shopId, promoId, body)
      return NextResponse.json({ success: true, data })
    }

    if (path === 'settings') {
      const data = await farmerService.updateShopSettings(shopId, body)
      return NextResponse.json({ success: true, data })
    }

    return NextResponse.json({ success: false, error: `Route not found: PUT /${path}` }, { status: 404 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 400 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await params
    const body = await req.json().catch(() => ({}))

    const auth = extractAuth(req)
    if (!auth || auth.role !== 'FARMER') {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }
    const shopId = auth.shopId || ''

    if (slug[0] === 'orders' && slug[2] === 'status' && slug.length === 3) {
      const orderId = slug[1]
      const data = await farmerService.updateOrderStatus(shopId, orderId, {
        ...body,
        userId: auth.userId,
      })
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'products' && slug[2] === 'toggle' && slug.length === 3) {
      const productId = slug[1]
      const data = await farmerService.toggleProductAvailability(shopId, productId)
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'promotions' && slug[2] === 'toggle' && slug.length === 3) {
      const promoId = slug[1]
      const data = await farmerService.togglePromotion(shopId, promoId)
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'settings' && slug[1] === 'toggle-open') {
      const data = await farmerService.toggleMasterOpen(shopId)
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'notifications' && slug[2] === 'read' && slug.length === 3) {
      const notifId = slug[1]
      const data = await farmerService.markNotificationRead(shopId, notifId)
      return NextResponse.json({ success: true, data })
    }

    return NextResponse.json({ success: false, error: 'Route not found' }, { status: 404 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 400 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await params

    const auth = extractAuth(req)
    if (!auth || auth.role !== 'FARMER') {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }
    const shopId = auth.shopId || ''

    if (slug[0] === 'products' && slug.length === 2) {
      const productId = slug[1]
      const data = await farmerService.deleteProduct(shopId, productId)
      return NextResponse.json({ success: true, data })
    }

    if (slug[0] === 'promotions' && slug.length === 2) {
      const promoId = slug[1]
      const data = await farmerService.deletePromotion(shopId, promoId)
      return NextResponse.json({ success: true, data })
    }

    return NextResponse.json({ success: false, error: 'Route not found' }, { status: 404 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 400 })
  }
}
