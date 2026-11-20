import { Router } from 'express'
import { farmerController } from '../controllers/farmer.controller'
import { requireFarmer } from '../middleware/auth'

const router = Router()

// Public Auth routes
router.post('/auth/login', farmerController.login)
router.post('/auth/register', farmerController.register)

// Protected Farmer routes
router.use(requireFarmer)

// Auth
router.get('/auth/me', farmerController.getMe)
router.post('/auth/change-password', farmerController.changePassword)

// Dashboard
router.get('/dashboard', farmerController.getDashboard)

// Orders
router.get('/orders', farmerController.getOrders)
router.get('/orders/:id', farmerController.getOrderById)
router.patch('/orders/:id/status', farmerController.updateOrderStatus)

// Products
router.get('/products', farmerController.getProducts)
router.post('/products', farmerController.createProduct)
router.put('/products/:id', farmerController.updateProduct)
router.patch('/products/:id/toggle', farmerController.toggleProductAvailability)
router.delete('/products/:id', farmerController.deleteProduct)

// Categories
router.get('/categories', farmerController.getCategories)
router.post('/categories', farmerController.createCategory)

// Inventory
router.get('/inventory', farmerController.getInventory)
router.post('/inventory/adjust/:id', farmerController.adjustStock)
router.get('/inventory/logs', farmerController.getStockLogs)

// Earnings & Payouts
router.get('/earnings', farmerController.getEarnings)
router.post('/earnings/payout', farmerController.requestPayout)
router.get('/earnings/export', farmerController.exportEarningsCsv)

// Reviews
router.get('/reviews', farmerController.getReviews)
router.post('/reviews/:id/reply', farmerController.replyReview)

// Promotions
router.get('/promotions', farmerController.getPromotions)
router.post('/promotions', farmerController.createPromotion)
router.put('/promotions/:id', farmerController.updatePromotion)
router.patch('/promotions/:id/toggle', farmerController.togglePromotion)
router.delete('/promotions/:id', farmerController.deletePromotion)

// Shop Settings
router.get('/settings', farmerController.getSettings)
router.put('/settings', farmerController.updateSettings)
router.patch('/settings/toggle-open', farmerController.toggleMasterOpen)

// Notifications
router.get('/notifications', farmerController.getNotifications)
router.patch('/notifications/:id/read', farmerController.markNotificationRead)
router.post('/notifications/mark-all-read', farmerController.markAllNotificationsRead)

export default router
