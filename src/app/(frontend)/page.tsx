import MeatigoApp from './MeatigoApp'

export const dynamic = 'force-dynamic'

const API = process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL

async function loadProducts() {
  try {
    const res = await fetch(`${API}/products`, { cache: 'no-store' })
    if (!res.ok) return undefined
    const json = await res.json()
    return json.data.map((p: Record<string, unknown>) => ({
      ...p,
      harvestDate: 'Sample date · refreshed at load',
    }))
  } catch {
    return undefined
  }
}

export default async function HomePage() {
  const initialProducts = await loadProducts()
  return <MeatigoApp initialProducts={initialProducts} />
}
