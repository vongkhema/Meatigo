import { createApp } from './app'

const PORT = process.env.PORT || 3001
const app = createApp()

app.listen(PORT, () => {
  console.log(`[Meatigo] Farmer REST API server running on port ${PORT}`)
  console.log(`[Meatigo] Available at http://localhost:${PORT}/api/farmer`)
})

export default app
