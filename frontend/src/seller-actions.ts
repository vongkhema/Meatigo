import { ApiError, api } from '@/lib/api'

export type SellerProduct = {
  id: number
  name: string
  price: number
  stock: number
  sizeLabel: string
  category: string
  live: boolean
}
export type SellerData = { farmName?: string; farmStatus: string | null; products: SellerProduct[] }
export type CategoryOption = { id: string; name: string; group: string }
export type NewProduct = {
  name: string
  price: number
  stock: number
  sizeLabel?: string
  categoryId: string
  imageUrl?: string
}
type Result<T> = { ok: true; data: T } | { ok: false; message: string }

const fail = (error: unknown, fallback: string) => ({
  ok: false as const,
  message: error instanceof ApiError ? error.message : fallback,
})

export async function listSellerProductsAction(): Promise<Result<SellerData>> {
  try {
    return { ok: true, data: await api<SellerData>('get', '/seller/products') }
  } catch (e) {
    return fail(e, 'We could not load your products.')
  }
}
export async function listCategoriesAction(): Promise<Result<CategoryOption[]>> {
  try {
    return { ok: true, data: await api<CategoryOption[]>('get', '/seller/categories') }
  } catch (e) {
    return fail(e, 'We could not load categories.')
  }
}
export async function createSellerProductAction(input: NewProduct): Promise<Result<{ id: number }>> {
  try {
    return { ok: true, data: await api<{ id: number }>('post', '/seller/products', input) }
  } catch (e) {
    return fail(e, 'We could not add the product.')
  }
}
export async function updateStockAction(id: number, stock: number): Promise<Result<null>> {
  try {
    await api('post', `/seller/products/${id}/stock`, { stock })
    return { ok: true, data: null }
  } catch (e) {
    return fail(e, 'We could not update the stock.')
  }
}

export type SellerOrderLine = {
  orderNo: string
  status: string
  name: string
  qty: number
  total: number
  createdAt: string
}
export type SellerOrders = { lines: SellerOrderLine[]; sales: number }

export async function listSellerOrdersAction(): Promise<Result<SellerOrders>> {
  try {
    return { ok: true, data: await api<SellerOrders>('get', '/seller/orders') }
  } catch (e) {
    return fail(e, 'We could not load your orders.')
  }
}

export async function updateSellerProductAction(
  id: number,
  patch: { price?: number; description?: string; live?: boolean },
): Promise<Result<null>> {
  try {
    await api('post', `/seller/products/${id}/edit`, patch)
    return { ok: true, data: null }
  } catch (e) {
    return fail(e, 'We could not update the product.')
  }
}
