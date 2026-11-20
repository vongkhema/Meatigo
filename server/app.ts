import express from 'express'
import cors from 'cors'
import farmerRoutes from './routes/farmer.routes'

export function createApp() {
  const app = express()

  app.use(
    cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  )

  app.use(express.json({ limit: '10mb' }))
  app.use(express.urlencoded({ extended: true }))

  // Mount Farmer REST API
  app.use('/api/farmer', farmerRoutes)

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'meatigo-farmer-api', timestamp: new Date() })
  })

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint not found' })
  })

  return app
}
