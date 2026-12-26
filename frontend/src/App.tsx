import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import AdminPayments from './AdminPayments'
import MeatigoApp from './MeatigoApp'
import { http } from './lib/api'

// Loads the products from the Express API, then shows the shop.
// If the API is slow or offline, the shop opens with the sample products.
function Home() {
  const [products, setProducts] = useState<any[] | undefined>()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let live = true
    const timer = setTimeout(() => live && setReady(true), 8000)
    http
      .get('/products')
      .then(({ data }) => {
        if (!live) return
        if (Array.isArray(data?.data) && data.data.length > 0) {
          setProducts(
            data.data.map((p: Record<string, unknown>) => ({
              ...p,
              harvestDate: 'Sample date · refreshed at load',
            })),
          )
        }
      })
      .catch(() => {})
      .finally(() => live && setReady(true))
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [])

  if (!ready) return <p style={{ padding: 24 }}>Loading Meatigo…</p>
  return <MeatigoApp initialProducts={products} />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin-payments" element={<AdminPayments />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
