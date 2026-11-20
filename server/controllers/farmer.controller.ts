import { Response } from 'express'
import { AuthenticatedRequest } from '../middleware/auth'
import { farmerService } from '../services/farmer.service'

export const farmerController = {
  // Auth
  async login(req: AuthenticatedRequest, res: Response) {
    try {
      const { email, password } = req.body
      if (!email || !password) {
        return res.status(400).json({ success: false, error: 'Email and password are required.' })
      }
      const result = await farmerService.login(email, password)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message || 'Login failed.' })
    }
  },

  async register(req: AuthenticatedRequest, res: Response) {
    try {
      const { email, password, fullName, phone, shopName, shopAddress } = req.body
      if (!email || !password || !fullName || !shopName) {
        return res.status(400).json({
          success: false,
          error: 'Email, password, full name, and shop name are required.',
        })
      }
      const result = await farmerService.register({
        email,
        password,
        fullName,
        phone,
        shopName,
        shopAddress,
      })
      return res.status(201).json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message || 'Registration failed.' })
    }
  },

  async getMe(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ success: false, error: 'Unauthorized.' })
      const result = await farmerService.getMe(req.user.userId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async changePassword(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ success: false, error: 'Unauthorized.' })
      const { currentPassword, newPassword } = req.body
      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          error: 'Both current password and new password are required.',
        })
      }
      const result = await farmerService.changePassword(
        req.user.userId,
        currentPassword,
        newPassword
      )
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Dashboard
  async getDashboard(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const days = req.query.days ? Number(req.query.days) : 7
      const data = await farmerService.getDashboard(shopId, days)
      return res.json({ success: true, data })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Orders
  async getOrders(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const { status, search, dateFrom, dateTo, page, limit } = req.query
      const result = await farmerService.getOrders(shopId, {
        status: status as string,
        search: search as string,
        dateFrom: dateFrom as string,
        dateTo: dateTo as string,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 15,
      })
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async getOrderById(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const orderId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const order = await farmerService.getOrderById(shopId, orderId)
      return res.json({ success: true, data: order })
    } catch (err: any) {
      return res.status(404).json({ success: false, error: err.message })
    }
  },

  async updateOrderStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const orderId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const { status, rejectionReason, note } = req.body
      if (!status) {
        return res.status(400).json({ success: false, error: 'Target status is required.' })
      }

      const updated = await farmerService.updateOrderStatus(shopId, orderId, {
        status,
        rejectionReason,
        note,
        userId: req.user?.userId,
      })
      return res.json({ success: true, data: updated })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Products
  async getProducts(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const { categoryId, search, isAvailable, page, limit } = req.query
      const result = await farmerService.getProducts(shopId, {
        categoryId: categoryId as string,
        search: search as string,
        isAvailable: isAvailable !== undefined ? isAvailable === 'true' : undefined,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 12,
      })
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async createProduct(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const product = await farmerService.createProduct(shopId, {
        ...req.body,
        userId: req.user?.userId,
      })
      return res.status(201).json({ success: true, data: product })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async updateProduct(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const productId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const product = await farmerService.updateProduct(shopId, productId, req.body)
      return res.json({ success: true, data: product })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async toggleProductAvailability(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const productId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const product = await farmerService.toggleProductAvailability(shopId, productId)
      return res.json({ success: true, data: product })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async deleteProduct(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const productId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const result = await farmerService.deleteProduct(shopId, productId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Categories
  async getCategories(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const cats = await farmerService.getCategories(shopId)
      return res.json({ success: true, data: cats })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async createCategory(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const { name } = req.body
      if (!shopId || !name) {
        return res.status(400).json({ success: false, error: 'Category name is required.' })
      }
      const cat = await farmerService.createCategory(shopId, name)
      return res.status(201).json({ success: true, data: cat })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Inventory
  async getInventory(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const result = await farmerService.getInventory(shopId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async adjustStock(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const productId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })

      const result = await farmerService.adjustStock(shopId, productId, {
        ...req.body,
        userId: req.user?.userId,
      })
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async getStockLogs(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const logs = await farmerService.getStockLogs(shopId)
      return res.json({ success: true, data: logs })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Earnings
  async getEarnings(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const timeframe = (req.query.timeframe as 'day' | 'week' | 'month') || 'day'
      const data = await farmerService.getEarnings(shopId, timeframe)
      return res.json({ success: true, data })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async requestPayout(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const payout = await farmerService.requestPayout(shopId, req.body)
      return res.status(201).json({ success: true, data: payout })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async exportEarningsCsv(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const csv = await farmerService.exportEarningsCsv(shopId)
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', `attachment; filename="meatigo-earnings-${Date.now()}.csv"`)
      return res.send(csv)
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Reviews
  async getReviews(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const rating = req.query.rating ? Number(req.query.rating) : undefined
      const filterReplied = req.query.filterReplied as 'all' | 'replied' | 'unreplied'
      const result = await farmerService.getReviews(shopId, { rating, filterReplied })
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async replyReview(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const reviewId = req.params.id as string
      const { reply } = req.body
      if (!shopId || !reply) {
        return res.status(400).json({ success: false, error: 'Reply text is required.' })
      }
      const updated = await farmerService.replyReview(shopId, reviewId, reply)
      return res.json({ success: true, data: updated })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Promotions
  async getPromotions(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const promos = await farmerService.getPromotions(shopId)
      return res.json({ success: true, data: promos })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async createPromotion(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const promo = await farmerService.createPromotion(shopId, req.body)
      return res.status(201).json({ success: true, data: promo })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async updatePromotion(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const promoId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const promo = await farmerService.updatePromotion(shopId, promoId, req.body)
      return res.json({ success: true, data: promo })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async togglePromotion(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const promoId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const promo = await farmerService.togglePromotion(shopId, promoId)
      return res.json({ success: true, data: promo })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async deletePromotion(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const promoId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const result = await farmerService.deletePromotion(shopId, promoId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Settings
  async getSettings(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const settings = await farmerService.getShopSettings(shopId)
      return res.json({ success: true, data: settings })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async updateSettings(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const updated = await farmerService.updateShopSettings(shopId, req.body)
      return res.json({ success: true, data: updated })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async toggleMasterOpen(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const updated = await farmerService.toggleMasterOpen(shopId)
      return res.json({ success: true, data: updated })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  // Notifications
  async getNotifications(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const result = await farmerService.getNotifications(shopId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async markNotificationRead(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      const notifId = req.params.id as string
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const result = await farmerService.markNotificationRead(shopId, notifId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },

  async markAllNotificationsRead(req: AuthenticatedRequest, res: Response) {
    try {
      const shopId = req.shopId
      if (!shopId) return res.status(400).json({ success: false, error: 'No shop associated.' })
      const result = await farmerService.markAllNotificationsRead(shopId)
      return res.json({ success: true, data: result })
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message })
    }
  },
}
