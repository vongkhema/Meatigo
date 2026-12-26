import { ApiError, api } from '@/lib/api'

export type AdminPayment = {
  id: string
  orderNo: string
  orderStatus: string
  method: string
  status: string
  amount: number
  note: string | null
  customerName: string
  customerEmail: string
  createdAt: string
  paidAt: string | null
}

type Result<T> = { ok: true; data: T } | { ok: false; message: string }

const fail = (error: unknown, fallback: string) => ({
  ok: false as const,
  message: error instanceof ApiError ? error.message : fallback,
})

export async function listAdminPaymentsAction(status: string): Promise<Result<AdminPayment[]>> {
  try {
    const query = status ? `?status=${encodeURIComponent(status)}` : ''
    const data = await api<AdminPayment[]>('get', `/admin/payments${query}`)
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not load payments.')
  }
}

export async function confirmPaymentAction(id: string): Promise<Result<null>> {
  try {
    await api('post', `/admin/payments/${encodeURIComponent(id)}/confirm`)
    return { ok: true, data: null }
  } catch (error) {
    return fail(error, 'We could not confirm the payment.')
  }
}

export async function rejectPaymentAction(id: string, reason?: string): Promise<Result<null>> {
  try {
    await api('post', `/admin/payments/${encodeURIComponent(id)}/reject`, { reason })
    return { ok: true, data: null }
  } catch (error) {
    return fail(error, 'We could not reject the payment.')
  }
}

export type AdminStats = {
  customers: number
  orders: number
  products: number
  members: number
  salesRevenue: number
  membershipRevenue: number
  paymentsToCheck: number
  openOrders: number
}

export type AdminOrder = {
  orderNo: string
  status: string
  customerName: string
  customerEmail: string
  area: string
  total: number
  discount: number
  items: number
  createdAt: string
}

export async function getAdminStatsAction(): Promise<Result<AdminStats>> {
  try {
    const data = await api<AdminStats>('get', '/admin/stats')
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not load the dashboard.')
  }
}

export async function listAdminOrdersAction(status: string): Promise<Result<AdminOrder[]>> {
  try {
    const query = status ? `?status=${encodeURIComponent(status)}` : ''
    const data = await api<AdminOrder[]>('get', `/admin/orders${query}`)
    return { ok: true, data }
  } catch (error) {
    return fail(error, 'We could not load orders.')
  }
}

export async function updateOrderStatusAction(
  orderNo: string,
  status: string,
): Promise<Result<null>> {
  try {
    await api('post', `/admin/orders/${encodeURIComponent(orderNo)}/status`, { status })
    return { ok: true, data: null }
  } catch (error) {
    return fail(error, 'We could not update the order.')
  }
}

export type AdminSeller = {
  id: string
  name: string
  status: string
  ownerName: string
  ownerEmail: string
  products: number
}
export type PendingProduct = {
  id: number
  name: string
  price: number
  stock: number
  farm: string
  category: string
}

export async function listAdminSellersAction(): Promise<Result<AdminSeller[]>> {
  try {
    return { ok: true, data: await api<AdminSeller[]>('get', '/admin/sellers') }
  } catch (e) {
    return fail(e, 'We could not load sellers.')
  }
}
export async function setSellerStatusAction(id: string, status: string): Promise<Result<null>> {
  try {
    await api('post', `/admin/sellers/${encodeURIComponent(id)}/status`, { status })
    return { ok: true, data: null }
  } catch (e) {
    return fail(e, 'We could not update the seller.')
  }
}
export async function listPendingProductsAction(): Promise<Result<PendingProduct[]>> {
  try {
    return { ok: true, data: await api<PendingProduct[]>('get', '/admin/pending-products') }
  } catch (e) {
    return fail(e, 'We could not load products.')
  }
}
export async function reviewProductAction(id: number, approve: boolean): Promise<Result<null>> {
  try {
    await api('post', `/admin/products/${id}/${approve ? 'approve' : 'reject'}`)
    return { ok: true, data: null }
  } catch (e) {
    return fail(e, 'We could not update the product.')
  }
}

export type AdminMember = {
  id: string
  name: string
  email: string
  phone: string | null
  tier: string
  startsAt: string
  expiresAt: string
  active: boolean
  freeDeliveriesUsed: number
}

export type AdminAccount = {
  id: string
  name: string
  email: string
  phone: string | null
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'SELLER'
  isActive: boolean
  createdAt: string
}

export async function listAdminAccountsAction(query: string): Promise<Result<AdminAccount[]>> {
  try {
    return { ok: true, data: await api<AdminAccount[]>('get', `/admin/users?q=${encodeURIComponent(query)}`) }
  } catch (error) {
    return fail(error, 'We could not load accounts.')
  }
}

export async function resetAccountPasswordAction(id: string): Promise<Result<{ tempPassword: string }>> {
  try {
    return { ok: true, data: await api<{ tempPassword: string }>('post', `/admin/users/${id}/reset-password`) }
  } catch (error) {
    return fail(error, 'We could not reset that password.')
  }
}

export async function listAdminMembersAction(): Promise<Result<AdminMember[]>> {
  try {
    return { ok: true, data: await api<AdminMember[]>('get', '/admin/memberships') }
  } catch (error) {
    return fail(error, 'We could not load memberships.')
  }
}

export async function manageMembershipAction(
  id: string,
  action: 'cancel' | 'extend',
  days?: number,
): Promise<Result<{ id: string; expiresAt: string }>> {
  try {
    return { ok: true, data: await api<{ id: string; expiresAt: string }>('post', `/admin/memberships/${id}/manage`, { action, days }) }
  } catch (error) {
    return fail(error, 'We could not update that membership.')
  }
}
