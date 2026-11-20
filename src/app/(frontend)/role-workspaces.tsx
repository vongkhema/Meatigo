'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'

import {
  createAccountAction,
  loginAction,
  logoutAction,
  updateProfileAction,
} from './auth-actions'
import {
  deleteAddressAction,
  deleteDeliveryZoneAction,
  deleteSellerProductAction,
  getAdminDashboardAction,
  getSellerOverviewAction,
  listAccountsAdminAction,
  listAddressesAction,
  listDeliveryZonesAction,
  listOrdersAction,
  listProductSubmissionsAction,
  listSellerOrdersAction,
  listSellerProductsAction,
  listSupportTicketsAction,
  resolveSupportTicketAction,
  reviewProductSubmissionAction,
  reviewSellerApplicationAction,
  saveAddressAction,
  saveDeliveryZoneAction,
  toggleSellerProductActiveAction,
  updateAccountStatusAction,
  updateOrderStatusAction,
  updateSellerProductStockAction,
  upsertSellerProductAction,
  type AddressView,
  type AdminDashboardView,
  type CatalogProductView,
  type DeliveryZoneView,
  type OrderView,
  type SellerOverviewView,
  type SupportTicketView,
} from './marketplace-actions'
import type { AppUserView } from '@/lib/auth-types'

type Role = 'customer' | 'seller' | 'admin'
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

const go = (path = '') => {
  window.location.hash = path
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const statusTone = (status?: string): Tone => {
  if (!status) return 'neutral'
  if (['approved', 'delivered', 'completed', 'resolved'].includes(status)) return 'success'
  if (['pending', 'placed', 'confirmed', 'preparing', 'in_review', 'open', 'changes_requested'].includes(status))
    return 'warning'
  if (['rejected', 'suspended', 'cancelled'].includes(status)) return 'danger'
  return 'info'
}

const CATEGORY_TO_GROUP: Record<string, string> = {
  Beef: 'Red Meat',
  Pork: 'Red Meat',
  Chicken: 'Poultry',
  Duck: 'Poultry',
  Salmon: 'Fish',
  'Shrimp / Prawn': 'Seafood',
  Crab: 'Seafood',
  Squid: 'Seafood',
  Shellfish: 'Seafood',
  'Sea Fish': 'Seafood',
}

function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  return <span className={`ws-badge ws-${tone}`}>{children}</span>
}

function EmptyState({
  title,
  text,
  action,
  onAction,
}: {
  title: string
  text: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="ws-empty">
      <span aria-hidden="true">＋</span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="primary" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

function Notice({
  title,
  children,
  tone = 'info',
}: {
  title: string
  children: React.ReactNode
  tone?: Tone
}) {
  return (
    <div className={`ws-notice ws-${tone}`}>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  )
}

const sellerTabs = [
  ['overview', 'Overview'],
  ['products', 'Products'],
  ['editor', 'Add product'],
  ['orders', 'Orders'],
  ['sales', 'Sales'],
  ['profile', 'Farm profile'],
]

const adminTabs = [
  ['overview', 'Overview'],
  ['sellers', 'Sellers'],
  ['products', 'Product review'],
  ['orders', 'Orders'],
  ['accounts', 'Accounts'],
  ['support', 'Complaints'],
  ['delivery', 'Delivery'],
]

const customerTabs = [
  ['overview', 'Account'],
  ['orders', 'My orders'],
  ['tracking', 'Tracking'],
  ['favorites', 'Favorites'],
  ['addresses', 'Addresses'],
]

export function AuthExperience({
  mode,
  onAuthenticated,
}: {
  mode: 'Login' | 'Create Account'
  onAuthenticated: (user: AppUserView) => void
}) {
  const [seller, setSeller] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError('')
    startTransition(async () => {
      const result =
        mode === 'Login' ? await loginAction(formData) : await createAccountAction(formData)
      if (!result.ok) {
        setError(result.message)
        return
      }
      onAuthenticated(result.user)
      go(result.user.accountType)
    })
  }
  return (
    <main className="ws-auth-page">
      <section className="ws-auth-aside">
        <button className="logo" onClick={() => go()}>
          <img className="brand-logo-image" src="/brand/meatigo-logo.png" alt="Meatigo" />
        </button>
        <div>
          <Badge tone="info">MEATIGO ACCOUNT</Badge>
          <h1>{mode === 'Login' ? 'Welcome back.' : 'Start with a simple account.'}</h1>
          <p>Shop, manage products, or review marketplace activity from one clear workspace.</p>
        </div>
        <ol>
          <li>
            <b>Customer</b>
            <span>Shop and follow orders</span>
          </li>
          <li>
            <b>Farm or supplier</b>
            <span>Apply, list products, fulfil orders</span>
          </li>
          <li>
            <b>Administrator</b>
            <span>Review access and marketplace activity</span>
          </li>
        </ol>
      </section>
      <section className="ws-auth-card">
        <button className="ws-back" onClick={() => go()}>
          ← Back to shop
        </button>
        <small>{mode === 'Login' ? 'SIGN IN' : 'CREATE ACCOUNT'}</small>
        <h2>{mode}</h2>
        <p>
          {mode === 'Login'
            ? 'Enter your details to continue.'
            : 'New accounts begin as customers unless you apply as a seller.'}
        </p>
        <form onSubmit={submit}>
          {mode === 'Create Account' && (
            <label>
              Full name
              <input
                name="fullName"
                required
                minLength={2}
                autoComplete="name"
                placeholder="Your full name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
            />
          </label>
          <label>
            Password
            <div className="ws-password">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete={mode === 'Login' ? 'current-password' : 'new-password'}
                placeholder="At least 8 characters"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>
          {mode === 'Create Account' && (
            <label className="ws-check">
              <input
                name="seller"
                type="checkbox"
                checked={seller}
                onChange={(event) => setSeller(event.target.checked)}
              />
              <span>
                <b>Register as a farm or supplier</b>
                <small>Your application will be pending until an administrator approves it.</small>
              </span>
            </label>
          )}
          {error && (
            <p className="ws-auth-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary" type="submit" disabled={isPending}>
            {isPending
              ? mode === 'Login'
                ? 'Signing in…'
                : 'Creating account…'
              : mode === 'Login'
                ? 'Sign in'
                : seller
                  ? 'Create account and apply'
                  : 'Create customer account'}
          </button>
        </form>
        <button className="text-btn" onClick={() => go(mode === 'Login' ? 'register' : 'login')}>
          {mode === 'Login'
            ? 'New to Meatigo? Create an account'
            : 'Already have an account? Sign in'}
        </button>
        <Notice title="Secure account">
          Your password is handled by Meatigo’s secure account service and is never exposed in the
          browser.
        </Notice>
      </section>
    </main>
  )
}

export function RoleWorkspace({
  role,
  currentUser = null,
  onAuthChange,
}: {
  role: Role
  currentUser?: AppUserView | null
  onAuthChange?: (user: AppUserView | null) => void
}) {
  const tabs = role === 'seller' ? sellerTabs : role === 'admin' ? adminTabs : customerTabs
  const [active, setActive] = useState('overview')
  const [isPending, startTransition] = useTransition()
  if (!currentUser)
    return <AuthExperience mode="Login" onAuthenticated={(user) => onAuthChange?.(user)} />
  if (currentUser.accountType !== role) {
    return (
      <main className="ws-access-denied">
        <div>
          <span>ACCESS RESTRICTED</span>
          <h1>This workspace belongs to {role} accounts.</h1>
          <p>
            You are signed in as a {currentUser.accountType}. Meatigo keeps customer, seller, and
            administrator permissions separate.
          </p>
          <button className="primary" onClick={() => go(currentUser.accountType)}>
            Open my workspace
          </button>
        </div>
      </main>
    )
  }
  const signOut = () => {
    startTransition(async () => {
      await logoutAction()
      onAuthChange?.(null)
      go('login')
    })
  }
  return (
    <main className="ws-shell">
      <aside className="ws-sidebar">
        <div className="ws-role">
          <span>{currentUser.fullName.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{currentUser.fullName}</strong>
            <small>{currentUser.email}</small>
          </div>
        </div>
        <nav>
          {tabs.map(([id, label]) => (
            <button
              key={id}
              className={active === id ? 'active' : ''}
              onClick={() =>
                role === 'customer' && ['orders', 'tracking', 'favorites'].includes(id)
                  ? go(id)
                  : setActive(id)
              }
            >
              {label}
            </button>
          ))}
        </nav>
        <button className="ws-signout" disabled={isPending} onClick={signOut}>
          {isPending ? 'Signing out…' : 'Sign out'}
        </button>
      </aside>
      <section className="ws-content">
        <header className="ws-content-head">
          <div>
            <small>{role.toUpperCase()} PORTAL</small>
            <h1>{tabs.find(([id]) => id === active)?.[1]}</h1>
          </div>
          <div>
            <button className="ws-help" onClick={() => go('contact')}>
              Help
            </button>
            <span className="ws-avatar">{currentUser.fullName.slice(0, 1).toUpperCase()}</span>
          </div>
        </header>
        {role === 'seller' && currentUser.sellerStatus !== 'approved' && (
          <Notice
            title={
              currentUser.sellerStatus === 'rejected'
                ? 'Seller application rejected'
                : currentUser.sellerStatus === 'suspended'
                  ? 'Seller account suspended'
                  : 'Seller application pending'
            }
            tone={currentUser.sellerStatus === 'rejected' || currentUser.sellerStatus === 'suspended' ? 'danger' : 'warning'}
          >
            Product publishing and order fulfilment unlock after a Meatigo administrator approves
            your supplier account.
          </Notice>
        )}
        {role === 'seller' ? (
          <SellerPanel
            active={active}
            setActive={setActive}
            currentUser={currentUser}
            onUserUpdate={(user) => onAuthChange?.(user)}
          />
        ) : role === 'admin' ? (
          <AdminPanel active={active} setActive={setActive} />
        ) : (
          <CustomerPanel
            active={active}
            currentUser={currentUser}
            onUserUpdate={(user) => onAuthChange?.(user)}
          />
        )}
      </section>
    </main>
  )
}

function Stat({ label, value, help }: { label: string; value: string; help: string }) {
  return (
    <article className="ws-stat">
      <small>{label}</small>
      <strong>{value}</strong>
      <span>{help}</span>
    </article>
  )
}

// -----------------------------------------------------------------------------
// Seller Panel
// -----------------------------------------------------------------------------
function SellerPanel({
  active,
  setActive,
  currentUser,
  onUserUpdate,
}: {
  active: string
  setActive: (value: string) => void
  currentUser: AppUserView
  onUserUpdate: (user: AppUserView) => void
}) {
  const [overview, setOverview] = useState<SellerOverviewView | null>(null)
  const [products, setProducts] = useState<CatalogProductView[]>([])
  const [orders, setOrders] = useState<OrderView[]>([])
  const [editingProduct, setEditingProduct] = useState<CatalogProductView | null>(null)
  const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({})
  const [orderFilter, setOrderFilter] = useState('all')
  const [feedback, setFeedback] = useState<{ tone: Tone; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  // Farm profile state
  const [businessName, setBusinessName] = useState(currentUser.businessName ?? '')
  const [fullName, setFullName] = useState(currentUser.fullName)
  const [phone, setPhone] = useState(currentUser.phone ?? '')
  const [province, setProvince] = useState(currentUser.province ?? 'Phnom Penh')
  const [businessDescription, setBusinessDescription] = useState(
    currentUser.businessDescription ?? '',
  )

  const refreshSellerData = useCallback(async () => {
    const [ovRes, prodRes, ordRes] = await Promise.all([
      getSellerOverviewAction(),
      listSellerProductsAction(),
      listSellerOrdersAction(),
    ])
    if (ovRes.ok) setOverview(ovRes.data)
    if (prodRes.ok) {
      setProducts(prodRes.data)
      const drafts: Record<number, number> = {}
      for (const p of prodRes.data) drafts[p.id] = p.stockQty
      setStockDrafts(drafts)
    }
    if (ordRes.ok) setOrders(ordRes.data)
  }, [])

  useEffect(() => {
    void refreshSellerData()
  }, [refreshSellerData, active])

  const sellerApproved = currentUser.sellerStatus === 'approved'
  const hasProducts = products.length > 0

  if (active === 'overview')
    return (
      <>
        <div className="ws-page-actions">
          <div>
            <h2>Good morning, {currentUser.fullName}</h2>
            <p>Manage your products, inventory, and incoming orders.</p>
          </div>
          <button
            className="primary"
            onClick={() => {
              setEditingProduct(null)
              setActive('editor')
            }}
          >
            Add product
          </button>
        </div>
        <div className="ws-stats">
          <Stat
            label="APPLICATION"
            value={
              currentUser.sellerStatus
                ? currentUser.sellerStatus.charAt(0).toUpperCase() +
                  currentUser.sellerStatus.slice(1)
                : 'Pending'
            }
            help={
              sellerApproved ? 'Verified Meatigo supplier' : 'Waiting for admin review'
            }
          />
          <Stat
            label="ACTIVE PRODUCTS"
            value={overview ? String(overview.activeProducts) : '0'}
            help={`${overview?.draftOrPendingProducts ?? 0} draft or pending`}
          />
          <Stat
            label="OPEN ORDERS"
            value={overview ? String(overview.openOrders) : '0'}
            help="Orders awaiting fulfilment"
          />
          <Stat
            label="NET EARNINGS"
            value={overview ? `$${overview.netEarnings.toFixed(2)}` : '$0.00'}
            help="After 7.5% platform fee"
          />
        </div>
        <section className="ws-panel">
          <h2>Getting started</h2>
          <div className="ws-steps">
            <div className="done">
              <b>1</b>
              <span>
                <strong>Create account</strong>
                <small>Account details completed</small>
              </span>
            </div>
            <div className={sellerApproved ? 'done' : 'current'}>
              <b>2</b>
              <span>
                <strong>Application review</strong>
                <small>
                  {sellerApproved
                    ? 'Supplier application approved'
                    : 'An administrator reviews your details'}
                </small>
              </span>
            </div>
            <div className={hasProducts ? 'done' : sellerApproved ? 'current' : ''}>
              <b>3</b>
              <span>
                <strong>Add products</strong>
                <small>Enter price, stock, origin, and batch</small>
              </span>
            </div>
            <div className={(overview?.completedOrders ?? 0) > 0 ? 'done' : ''}>
              <b>4</b>
              <span>
                <strong>Receive orders</strong>
                <small>Accept, prepare, and update status</small>
              </span>
            </div>
          </div>
        </section>
      </>
    )

  if (active === 'products')
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>My products</h2>
            <p>Manage price, stock, availability, and approval status.</p>
          </div>
          <button
            className="primary"
            onClick={() => {
              setEditingProduct(null)
              setActive('editor')
            }}
          >
            Add product
          </button>
        </div>
        {feedback && (
          <Notice title={feedback.tone === 'danger' ? 'Action failed' : 'Updated'} tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {products.length === 0 ? (
          <EmptyState
            title="No seller products yet"
            text="Create your first product listing with price, stock, batch, and origin details."
            action="Add product"
            onAction={() => {
              setEditingProduct(null)
              setActive('editor')
            }}
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <b>{product.name}</b>
                      <small>
                        {product.category} · {product.priceUnit || 'per kg'} · Batch {product.batch}
                      </small>
                    </td>
                    <td>${product.price.toFixed(2)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          className="ws-stock"
                          type="number"
                          min="0"
                          step="1"
                          value={stockDrafts[product.id] ?? product.stockQty}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [product.id]: Number(e.target.value),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="ws-link"
                          disabled={isPending}
                          onClick={() => {
                            setFeedback(null)
                            startTransition(async () => {
                              const res = await updateSellerProductStockAction(
                                product.id,
                                stockDrafts[product.id] ?? 0,
                              )
                              if (!res.ok) {
                                setFeedback({ tone: 'danger', text: res.message })
                                return
                              }
                              setFeedback({ tone: 'success', text: `Stock updated for ${product.name}.` })
                              await refreshSellerData()
                            })
                          }}
                        >
                          Save
                        </button>
                      </div>
                    </td>
                    <td>
                      <Badge tone={statusTone(product.approvalStatus)}>
                        {product.approvalStatus || 'draft'}
                      </Badge>{' '}
                      {!product.isActive && <Badge>Inactive</Badge>}
                    </td>
                    <td>
                      <button
                        className="ws-link"
                        onClick={() => {
                          setEditingProduct(product)
                          setActive('editor')
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="ws-link"
                        disabled={isPending}
                        onClick={() => {
                          setFeedback(null)
                          startTransition(async () => {
                            const res = await toggleSellerProductActiveAction(
                              product.id,
                              !product.isActive,
                            )
                            if (!res.ok) {
                              setFeedback({ tone: 'danger', text: res.message })
                              return
                            }
                            await refreshSellerData()
                          })
                        }}
                      >
                        {product.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        className="ws-link ws-danger-text"
                        disabled={isPending}
                        onClick={() => {
                          setFeedback(null)
                          startTransition(async () => {
                            const res = await deleteSellerProductAction(product.id)
                            if (!res.ok) {
                              setFeedback({ tone: 'danger', text: res.message })
                              return
                            }
                            setFeedback({ tone: 'success', text: `${product.name} removed.` })
                            await refreshSellerData()
                          })
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )

  if (active === 'editor')
    return (
      <ProductEditor
        initialProduct={editingProduct}
        sellerApproved={sellerApproved}
        onCancel={() => {
          setEditingProduct(null)
          setActive('products')
        }}
        onSaved={async () => {
          setEditingProduct(null)
          await refreshSellerData()
          setActive('products')
        }}
      />
    )

  if (active === 'orders') {
    const filteredOrders = orders.filter((order) =>
      orderFilter === 'all' ? true : order.status === orderFilter,
    )
    const nextStage: Record<string, { status: string; label: string } | undefined> = {
      placed: { status: 'confirmed', label: 'Confirm order' },
      confirmed: { status: 'preparing', label: 'Mark preparing' },
      preparing: { status: 'delivery-arranged', label: 'Arrange delivery' },
      'delivery-arranged': { status: 'out-for-delivery', label: 'Out for delivery' },
      'out-for-delivery': { status: 'delivered', label: 'Mark delivered' },
    }
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Incoming orders</h2>
            <p>Accept only orders you can fulfil and update delivery stages.</p>
          </div>
          <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="placed">Placed (needs response)</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="delivery-arranged">Delivery arranged</option>
            <option value="out-for-delivery">Out for delivery</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        {feedback && (
          <Notice title="Order update" tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {filteredOrders.length === 0 ? (
          <EmptyState
            title="No incoming orders"
            text="Orders containing your approved products will appear here."
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const next = nextStage[order.status]
                  return (
                    <tr key={order.id}>
                      <td>
                        <b>{order.orderNumber}</b>
                        <small>
                          {order.deliverySlot} · {order.paymentMethod}
                        </small>
                      </td>
                      <td>
                        {order.items.map((item) => `${item.quantity}× ${item.productName}`).join(', ')}
                        <small>{order.address}</small>
                      </td>
                      <td>${order.subtotal.toFixed(2)}</td>
                      <td>
                        <Badge tone={statusTone(order.status)}>{order.status}</Badge>
                      </td>
                      <td>
                        {next && (
                          <button
                            className="ws-link"
                            disabled={isPending}
                            onClick={() => {
                              startTransition(async () => {
                                const res = await updateOrderStatusAction(order.id, next.status)
                                if (!res.ok) {
                                  setFeedback({ tone: 'danger', text: res.message })
                                  return
                                }
                                setFeedback({
                                  tone: 'success',
                                  text: `${order.orderNumber} updated to ${next.status}.`,
                                })
                                await refreshSellerData()
                              })
                            }}
                          >
                            {next.label}
                          </button>
                        )}
                        {order.status === 'placed' && (
                          <button
                            className="ws-link ws-danger-text"
                            disabled={isPending}
                            onClick={() => {
                              startTransition(async () => {
                                const res = await updateOrderStatusAction(
                                  order.id,
                                  'cancelled',
                                  'Declined by supplier due to stock.',
                                )
                                if (res.ok) await refreshSellerData()
                              })
                            }}
                          >
                            Out of stock
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  if (active === 'sales') {
    const completedOrders = orders.filter((o) => ['delivered', 'completed'].includes(o.status))
    return (
      <>
        <div className="ws-stats">
          <Stat
            label="COMPLETED ORDERS"
            value={String(overview?.completedOrders ?? 0)}
            help="Delivered orders"
          />
          <Stat
            label="GROSS SALES"
            value={`$${(overview?.grossSales ?? 0).toFixed(2)}`}
            help="Total order subtotal"
          />
          <Stat
            label="NET EARNINGS"
            value={`$${(overview?.netEarnings ?? 0).toFixed(2)}`}
            help="After 7.5% Meatigo fee"
          />
        </div>
        <section className="ws-panel">
          {completedOrders.length === 0 ? (
            <EmptyState
              title="No completed sales yet"
              text="Completed and delivered orders will appear here."
            />
          ) : (
            <div className="ws-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Gross</th>
                    <th>Net (92.5%)</th>
                  </tr>
                </thead>
                <tbody>
                  {completedOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <b>{order.orderNumber}</b>
                      </td>
                      <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                      <td>{order.items.reduce((s, i) => s + i.quantity, 0)} items</td>
                      <td>${order.subtotal.toFixed(2)}</td>
                      <td>${(order.subtotal * 0.925).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    )
  }

  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Farm or supplier profile</h2>
          <p>Keep contact and business details accurate for verification.</p>
        </div>
        <Badge tone={statusTone(currentUser.sellerStatus)}>
          {currentUser.sellerStatus || 'pending'}
        </Badge>
      </div>
      {feedback && (
        <Notice title={feedback.tone === 'danger' ? 'Update failed' : 'Profile saved'} tone={feedback.tone}>
          {feedback.text}
        </Notice>
      )}
      <form
        className="ws-form"
        onSubmit={(event) => {
          event.preventDefault()
          setFeedback(null)
          startTransition(async () => {
            const res = await updateProfileAction({
              fullName,
              phone,
              businessName,
              province,
              businessDescription,
            })
            if (!res.ok) {
              setFeedback({ tone: 'danger', text: res.message })
              return
            }
            onUserUpdate(res.user)
            setFeedback({ tone: 'success', text: 'Supplier profile updated.' })
          })
        }}
      >
        <div>
          <label>
            Business name
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Business or farm name"
            />
          </label>
          <label>
            Contact person
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
            />
          </label>
        </div>
        <div>
          <label>
            Phone number
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+855 ..."
            />
          </label>
          <label>
            Province
            <select value={province} onChange={(e) => setProvince(e.target.value)}>
              <option value="Phnom Penh">Phnom Penh</option>
              <option value="Kandal">Kandal</option>
              <option value="Kampot">Kampot</option>
              <option value="Siem Reap">Siem Reap</option>
              <option value="Takeo">Takeo</option>
              <option value="Battambang">Battambang</option>
              <option value="Other">Other</option>
            </select>
          </label>
        </div>
        <label>
          Business description
          <textarea
            rows={4}
            value={businessDescription}
            onChange={(e) => setBusinessDescription(e.target.value)}
            placeholder="Describe your farm, catch methods, certifications, and cold-chain handling."
          />
        </label>
        <button className="primary" type="submit" disabled={isPending}>
          {isPending ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </section>
  )
}

function ProductEditor({
  initialProduct,
  sellerApproved,
  onSaved,
  onCancel,
}: {
  initialProduct: CatalogProductView | null
  sellerApproved: boolean
  onSaved: () => Promise<void> | void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialProduct?.name ?? '')
  const [category, setCategory] = useState(initialProduct?.category ?? 'Salmon')
  const [description, setDescription] = useState(initialProduct?.description ?? '')
  const [price, setPrice] = useState(initialProduct ? String(initialProduct.price) : '')
  const [priceUnit, setPriceUnit] = useState(initialProduct?.priceUnit ?? 'per kg')
  const [stockQty, setStockQty] = useState(initialProduct ? String(initialProduct.stockQty) : '10')
  const [countryOfOrigin, setCountryOfOrigin] = useState(
    initialProduct?.countryOfOrigin ?? 'Cambodia',
  )
  const [batch, setBatch] = useState(initialProduct?.batch ?? '')
  const [image, setImage] = useState(initialProduct?.image ?? '')
  const [selectedFileLabel, setSelectedFileLabel] = useState('')
  const [available, setAvailable] = useState(initialProduct?.isActive ?? true)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const handleSave = (submitForApproval: boolean) => {
    setError('')
    startTransition(async () => {
      const res = await upsertSellerProductAction({
        id: initialProduct?.id,
        name,
        category,
        group: CATEGORY_TO_GROUP[category] ?? 'Seafood',
        price: Number(price),
        priceUnit,
        stockQty: Number(stockQty),
        countryOfOrigin,
        batch,
        description,
        image,
        available,
        submitForApproval,
      })
      if (!res.ok) {
        setError(res.message)
        return
      }
      await onSaved()
    })
  }

  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>{initialProduct ? `Edit: ${initialProduct.name}` : 'Add product'}</h2>
          <p>Use verified information customers can understand.</p>
        </div>
        <Badge tone={statusTone(initialProduct?.approvalStatus)}>
          {initialProduct?.approvalStatus || 'Draft'}
        </Badge>
      </div>
      <form
        className="ws-form"
        onSubmit={(event) => {
          event.preventDefault()
          handleSave(true)
        }}
      >
        <div>
          <label>
            Product name
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Example: Salmon Skin On"
            />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="Salmon">Salmon</option>
              <option value="Beef">Beef</option>
              <option value="Pork">Pork</option>
              <option value="Chicken">Chicken</option>
              <option value="Duck">Duck</option>
              <option value="Shrimp / Prawn">Shrimp / Prawn</option>
              <option value="Crab">Crab</option>
              <option value="Squid">Squid</option>
              <option value="Shellfish">Shellfish</option>
              <option value="Sea Fish">Sea Fish</option>
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the cut, condition, size, and suitable uses."
          />
        </label>
        <div>
          <label>
            Price (USD)
            <input
              required
              type="number"
              min="0.1"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
            />
          </label>
          <label>
            Unit
            <select value={priceUnit} onChange={(e) => setPriceUnit(e.target.value)}>
              <option value="per kg">Per kg</option>
              <option value="per pack">Per pack</option>
              <option value="per item">Per item</option>
            </select>
          </label>
        </div>
        <div>
          <label>
            Stock quantity
            <input
              required
              type="number"
              min="0"
              step="1"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              placeholder="0"
            />
          </label>
          <label>
            Country of origin
            <input
              required
              value={countryOfOrigin}
              onChange={(e) => setCountryOfOrigin(e.target.value)}
              placeholder="Cambodia"
            />
          </label>
        </div>
        <div>
          <label>
            Batch number
            <input
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              placeholder="Enter verified batch"
            />
          </label>
          <label>
            Product photo
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) {
                  setSelectedFileLabel(file.name)
                }
              }}
            />
            {selectedFileLabel && <small>Selected photo: {selectedFileLabel}</small>}
          </label>
        </div>
        <label>
          Photo URL (optional)
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="/products/salmon-fillet-portions.png"
          />
        </label>
        <label className="ws-check">
          <input
            type="checkbox"
            checked={available}
            onChange={(event) => setAvailable(event.target.checked)}
          />
          <span>
            <b>Available for customers</b>
            <small>Turn this off when the product cannot be ordered.</small>
          </span>
        </label>
        <Notice title="Before submitting" tone={sellerApproved ? 'info' : 'warning'}>
          {sellerApproved
            ? 'Confirm price, stock, origin, and batch information. Administrators review new submissions.'
            : 'You can save drafts now. Submitting live requires your supplier account to be approved.'}
        </Notice>
        {error && (
          <p className="ws-auth-error" role="alert">
            {error}
          </p>
        )}
        <div className="ws-form-actions">
          <button
            type="button"
            className="secondary"
            disabled={isPending}
            onClick={() => handleSave(false)}
          >
            {isPending ? 'Saving…' : 'Save draft'}
          </button>
          <button type="submit" className="primary" disabled={isPending}>
            {isPending ? 'Submitting…' : 'Submit for approval'}
          </button>
          {initialProduct && (
            <button type="button" className="text-btn" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

// -----------------------------------------------------------------------------
// Admin Panel
// -----------------------------------------------------------------------------
function AdminPanel({
  active,
  setActive,
}: {
  active: string
  setActive: (tab: string) => void
}) {
  const [dashboard, setDashboard] = useState<AdminDashboardView | null>(null)
  const [accounts, setAccounts] = useState<AppUserView[]>([])
  const [submissions, setSubmissions] = useState<CatalogProductView[]>([])
  const [orders, setOrders] = useState<OrderView[]>([])
  const [tickets, setTickets] = useState<SupportTicketView[]>([])
  const [zones, setZones] = useState<DeliveryZoneView[]>([])

  const [statusFilter, setStatusFilter] = useState('all')
  const [notesById, setNotesById] = useState<Record<string, string>>({})
  const [zoneName, setZoneName] = useState('')
  const [zoneDistricts, setZoneDistricts] = useState('')
  const [zoneFee, setZoneFee] = useState('')
  const [zoneFreeOver, setZoneFreeOver] = useState('')
  const [feedback, setFeedback] = useState<{ tone: Tone; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const refreshAdmin = useCallback(async () => {
    const [dashRes, accRes, subRes, ordRes, tickRes, zoneRes] = await Promise.all([
      getAdminDashboardAction(),
      listAccountsAdminAction(),
      listProductSubmissionsAction(),
      listOrdersAction(),
      listSupportTicketsAction(),
      listDeliveryZonesAction(),
    ])
    if (dashRes.ok) setDashboard(dashRes.data)
    if (accRes.ok) setAccounts(accRes.data)
    if (subRes.ok) setSubmissions(subRes.data)
    if (ordRes.ok) setOrders(ordRes.data)
    if (tickRes.ok) setTickets(tickRes.data)
    if (zoneRes.ok) setZones(zoneRes.data)
  }, [])

  useEffect(() => {
    void refreshAdmin()
  }, [refreshAdmin, active])

  if (active === 'overview')
    return (
      <>
        <div className="ws-stats">
          <Stat
            label="CUSTOMERS"
            value={dashboard ? String(dashboard.customers) : '0'}
            help="Registered shoppers"
          />
          <Stat
            label="SELLERS"
            value={dashboard ? String(dashboard.sellers) : '0'}
            help={`${dashboard?.pendingSellers ?? 0} pending review`}
          />
          <Stat
            label="ORDERS"
            value={dashboard ? String(dashboard.orders) : '0'}
            help="Total marketplace orders"
          />
          <Stat
            label="PRODUCTS"
            value={dashboard ? String(dashboard.products) : '0'}
            help={`${dashboard?.pendingProducts ?? 0} awaiting review`}
          />
        </div>
        <div className="ws-grid">
          <section className="ws-panel">
            <h2>Review queues</h2>
            <ul className="ws-queue">
              <li>
                <span>Seller applications</span>
                <button className="ws-link" onClick={() => setActive('sellers')}>
                  <Badge tone={(dashboard?.pendingSellers ?? 0) > 0 ? 'warning' : 'success'}>
                    {dashboard?.pendingSellers ?? 0} pending
                  </Badge>
                </button>
              </li>
              <li>
                <span>Product submissions</span>
                <button className="ws-link" onClick={() => setActive('products')}>
                  <Badge tone={(dashboard?.pendingProducts ?? 0) > 0 ? 'warning' : 'success'}>
                    {dashboard?.pendingProducts ?? 0} pending
                  </Badge>
                </button>
              </li>
              <li>
                <span>Complaints and refunds</span>
                <button className="ws-link" onClick={() => setActive('support')}>
                  <Badge tone={(dashboard?.openTickets ?? 0) > 0 ? 'warning' : 'success'}>
                    {dashboard?.openTickets ?? 0} open
                  </Badge>
                </button>
              </li>
            </ul>
          </section>
          <section className="ws-panel">
            <h2>Operations summary</h2>
            <Notice title="Marketplace active" tone="success">
              Role-based access, order tracking, and delivery zones are connected and ready for
              moderation.
            </Notice>
            <Notice title="Delivery coverage" tone="info">
              {zones.length} active Phnom Penh &amp; Kandal delivery zones published.
            </Notice>
          </section>
        </div>
      </>
    )

  if (active === 'sellers') {
    const sellers = accounts
      .filter((a) => a.accountType === 'seller')
      .filter((a) => (statusFilter === 'all' ? true : a.sellerStatus === statusFilter))
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Seller applications</h2>
            <p>Review supplier applications, then approve, reject, or suspend.</p>
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
        {feedback && (
          <Notice title="Seller status updated" tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {sellers.length === 0 ? (
          <EmptyState
            title="No seller applications"
            text="Supplier signups and verification updates will appear here."
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {sellers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.businessName || s.fullName}</b>
                      <small>
                        {s.fullName} · {s.email}
                      </small>
                    </td>
                    <td>{s.province || 'Phnom Penh'}</td>
                    <td>
                      <Badge tone={statusTone(s.sellerStatus)}>{s.sellerStatus || 'pending'}</Badge>
                    </td>
                    <td>
                      <input
                        placeholder="Optional note"
                        value={notesById[String(s.id)] ?? ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [String(s.id)]: e.target.value }))
                        }
                        style={{ marginBottom: 6 }}
                      />
                      <div>
                        {(
                          [
                            ['approved', 'Approve'],
                            ['rejected', 'Reject'],
                            ['suspended', 'Suspend'],
                            ['pending', 'Reinstate'],
                          ] as const
                        ).map(([nextStatus, label]) => (
                          <button
                            key={nextStatus}
                            className={`ws-link ${nextStatus === 'rejected' || nextStatus === 'suspended' ? 'ws-danger-text' : ''}`}
                            disabled={isPending}
                            onClick={() => {
                              startTransition(async () => {
                                const res = await reviewSellerApplicationAction(
                                  String(s.id),
                                  nextStatus,
                                  notesById[String(s.id)],
                                )
                                if (!res.ok) {
                                  setFeedback({ tone: 'danger', text: res.message })
                                  return
                                }
                                setFeedback({
                                  tone: 'success',
                                  text: `${s.businessName || s.fullName} marked as ${nextStatus}.`,
                                })
                                await refreshAdmin()
                              })
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  if (active === 'products') {
    const filtered = submissions.filter((p) =>
      statusFilter === 'all' ? true : p.approvalStatus === statusFilter,
    )
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Product submissions</h2>
            <p>Check origin, price, stock, and batch details before publishing to storefront.</p>
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes requested</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        {feedback && (
          <Notice title="Product moderation" tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {filtered.length === 0 ? (
          <EmptyState
            title="No products awaiting review"
            text="Seller-submitted listings will appear here."
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Origin / Batch</th>
                  <th>Price / Stock</th>
                  <th>Status</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <small>
                        {p.farm} · {p.category}
                      </small>
                    </td>
                    <td>
                      {p.countryOfOrigin || 'Cambodia'}
                      <small>Batch {p.batch}</small>
                    </td>
                    <td>
                      ${p.price.toFixed(2)} ({p.priceUnit || 'per kg'})
                      <small>{p.stockQty} in stock</small>
                    </td>
                    <td>
                      <Badge tone={statusTone(p.approvalStatus)}>{p.approvalStatus}</Badge>
                    </td>
                    <td>
                      <input
                        placeholder="Review note"
                        value={notesById[String(p.id)] ?? ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [String(p.id)]: e.target.value }))
                        }
                        style={{ marginBottom: 6 }}
                      />
                      <div>
                        {(
                          [
                            ['approved', 'Approve'],
                            ['changes_requested', 'Request changes'],
                            ['rejected', 'Reject'],
                          ] as const
                        ).map(([decision, label]) => (
                          <button
                            key={decision}
                            className={`ws-link ${decision === 'rejected' ? 'ws-danger-text' : ''}`}
                            disabled={isPending}
                            onClick={() => {
                              startTransition(async () => {
                                const res = await reviewProductSubmissionAction(
                                  p.id,
                                  decision,
                                  notesById[String(p.id)],
                                )
                                if (!res.ok) {
                                  setFeedback({ tone: 'danger', text: res.message })
                                  return
                                }
                                setFeedback({
                                  tone: 'success',
                                  text: `${p.name} updated to ${decision.replace('_', ' ')}.`,
                                })
                                await refreshAdmin()
                              })
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  if (active === 'orders') {
    const filteredOrders = orders.filter((o) =>
      statusFilter === 'all' ? true : o.status === statusFilter,
    )
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>All orders</h2>
            <p>Monitor fulfilment and advance stages across every order.</p>
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="placed">Placed</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="delivery-arranged">Delivery arranged</option>
            <option value="out-for-delivery">Out for delivery</option>
            <option value="delivered">Delivered</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <OrderFlow />
        {feedback && (
          <Notice title="Order updated" tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {filteredOrders.length === 0 ? (
          <EmptyState
            title="No orders recorded"
            text="Orders placed by customers will appear here."
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Items &amp; Address</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Update stage</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <b>{order.orderNumber}</b>
                      <small>{new Date(order.createdAt).toLocaleString()}</small>
                    </td>
                    <td>
                      {order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                      <small>{order.address}</small>
                    </td>
                    <td>${order.estimatedTotal.toFixed(2)}</td>
                    <td>
                      <Badge tone={statusTone(order.status)}>{order.status}</Badge>
                    </td>
                    <td>
                      <select
                        value={order.status}
                        disabled={isPending}
                        onChange={(e) => {
                          const next = e.target.value
                          startTransition(async () => {
                            const res = await updateOrderStatusAction(order.id, next)
                            if (res.ok) {
                              setFeedback({
                                tone: 'success',
                                text: `${order.orderNumber} updated to ${next}.`,
                              })
                              await refreshAdmin()
                            }
                          })
                        }}
                      >
                        <option value="placed">placed</option>
                        <option value="confirmed">confirmed</option>
                        <option value="preparing">preparing</option>
                        <option value="delivery-arranged">delivery-arranged</option>
                        <option value="out-for-delivery">out-for-delivery</option>
                        <option value="delivered">delivered</option>
                        <option value="completed">completed</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  if (active === 'accounts') {
    const filteredAccounts = accounts.filter((a) =>
      statusFilter === 'all' ? true : a.accountType === statusFilter,
    )
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Accounts and permissions</h2>
            <p>Manage customer, seller, and administrator access.</p>
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All roles</option>
            <option value="customer">Customer</option>
            <option value="seller">Seller</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        {feedback && (
          <Notice title="Account updated" tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {filteredAccounts.length === 0 ? (
          <EmptyState
            title="No accounts found"
            text="Registered customer and supplier accounts appear here."
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((acc) => (
                  <tr key={acc.id}>
                    <td>
                      <b>{acc.fullName}</b>
                      <small>{acc.email}</small>
                    </td>
                    <td>
                      <Badge tone="info">{acc.accountType}</Badge>
                    </td>
                    <td>
                      <Badge tone={acc.isSuspended ? 'danger' : 'success'}>
                        {acc.isSuspended ? 'Suspended' : 'Active'}
                      </Badge>
                    </td>
                    <td>
                      <button
                        className={`ws-link ${!acc.isSuspended ? 'ws-danger-text' : ''}`}
                        disabled={isPending || acc.accountType === 'admin'}
                        onClick={() => {
                          startTransition(async () => {
                            const res = await updateAccountStatusAction(
                              String(acc.id),
                              !acc.isSuspended,
                            )
                            if (!res.ok) {
                              setFeedback({ tone: 'danger', text: res.message })
                              return
                            }
                            setFeedback({
                              tone: 'success',
                              text: `${acc.fullName} ${acc.isSuspended ? 'reinstated' : 'suspended'}.`,
                            })
                            await refreshAdmin()
                          })
                        }}
                      >
                        {acc.isSuspended ? 'Reinstate' : 'Suspend'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  if (active === 'support') {
    const filteredTickets = tickets.filter((t) =>
      statusFilter === 'all' ? true : t.status === statusFilter,
    )
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Complaints and refunds</h2>
            <p>Review evidence and record resolutions for customer tickets.</p>
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_review">In review</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        {feedback && (
          <Notice title="Support ticket updated" tone={feedback.tone}>
            {feedback.text}
          </Notice>
        )}
        {filteredTickets.length === 0 ? (
          <EmptyState
            title="No support requests"
            text="Customer refund requests and order complaints will appear here."
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Resolution</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <b>{t.subject}</b>
                      <small>
                        {t.orderNumber ? `Order ${t.orderNumber} · ` : ''}
                        {t.userEmail || t.ticketType}
                      </small>
                    </td>
                    <td>{t.message}</td>
                    <td>
                      <Badge tone={statusTone(t.status)}>{t.status}</Badge>
                    </td>
                    <td>
                      <input
                        placeholder="Resolution note"
                        value={notesById[t.id] ?? t.resolutionNote ?? ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        style={{ marginBottom: 6 }}
                      />
                      <div>
                        <button
                          className="ws-link"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await resolveSupportTicketAction(t.id, 'in_review', notesById[t.id])
                              await refreshAdmin()
                            })
                          }
                        >
                          Review
                        </button>
                        <button
                          className="ws-link"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await resolveSupportTicketAction(t.id, 'resolved', notesById[t.id])
                              setFeedback({ tone: 'success', text: `Ticket "${t.subject}" resolved.` })
                              await refreshAdmin()
                            })
                          }
                        >
                          Resolve
                        </button>
                        <button
                          className="ws-link ws-danger-text"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await resolveSupportTicketAction(t.id, 'rejected', notesById[t.id])
                              await refreshAdmin()
                            })
                          }
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Delivery areas and fees</h2>
          <p>Publish only confirmed service areas and fees.</p>
        </div>
      </div>
      {feedback && (
        <Notice title="Delivery zones" tone={feedback.tone}>
          {feedback.text}
        </Notice>
      )}
      <form
        className="ws-form ws-delivery"
        onSubmit={(event) => {
          event.preventDefault()
          setFeedback(null)
          startTransition(async () => {
            const res = await saveDeliveryZoneAction({
              name: zoneName,
              coveredDistricts: zoneDistricts,
              feeUsd: Number(zoneFee || 0),
              freeOverUsd: zoneFreeOver.trim() ? Number(zoneFreeOver) : null,
            })
            if (!res.ok) {
              setFeedback({ tone: 'danger', text: res.message })
              return
            }
            setZoneName('')
            setZoneDistricts('')
            setZoneFee('')
            setZoneFreeOver('')
            setFeedback({ tone: 'success', text: `Delivery zone "${res.data.name}" saved.` })
            await refreshAdmin()
          })
        }}
      >
        <label>
          Area name
          <input
            required
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            placeholder="Example: Central Phnom Penh"
          />
        </label>
        <label>
          Covered districts
          <input
            required
            value={zoneDistricts}
            onChange={(e) => setZoneDistricts(e.target.value)}
            placeholder="Daun Penh, Chamkar Mon, BKK"
          />
        </label>
        <label>
          Delivery fee (USD)
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={zoneFee}
            onChange={(e) => setZoneFee(e.target.value)}
            placeholder="3.00"
          />
        </label>
        <label>
          Free over (USD)
          <input
            type="number"
            min="0"
            step="0.01"
            value={zoneFreeOver}
            onChange={(e) => setZoneFreeOver(e.target.value)}
            placeholder="75"
          />
        </label>
        <button className="primary" type="submit" disabled={isPending}>
          {isPending ? 'Saving…' : 'Save area'}
        </button>
      </form>
      {zones.length === 0 ? (
        <EmptyState
          title="No delivery areas configured"
          text="Add a service area before making delivery promises."
        />
      ) : (
        <div className="ws-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Area</th>
                <th>Districts</th>
                <th>Fee</th>
                <th>Free threshold</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id}>
                  <td>
                    <b>{z.name}</b>
                    <small>{z.code}</small>
                  </td>
                  <td>{z.coveredDistricts}</td>
                  <td>${z.feeUsd.toFixed(2)}</td>
                  <td>{z.freeOverUsd ? `Free over $${z.freeOverUsd.toFixed(2)}` : 'Standard'}</td>
                  <td>
                    <button
                      className="ws-link ws-danger-text"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await deleteDeliveryZoneAction(z.id)
                          await refreshAdmin()
                        })
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// -----------------------------------------------------------------------------
// Customer Panel
// -----------------------------------------------------------------------------
function CustomerPanel({
  active,
  currentUser,
  onUserUpdate,
}: {
  active: string
  currentUser: AppUserView
  onUserUpdate: (user: AppUserView) => void
}) {
  const [fullName, setFullName] = useState(currentUser.fullName)
  const [phone, setPhone] = useState(currentUser.phone ?? '')
  const [profileNotice, setProfileNotice] = useState<{ tone: Tone; text: string } | null>(null)

  const [addresses, setAddresses] = useState<AddressView[]>([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [addrLabel, setAddrLabel] = useState('Home')
  const [recipientName, setRecipientName] = useState(currentUser.fullName)
  const [addrPhone, setAddrPhone] = useState(currentUser.phone ?? '')
  const [deliveryArea, setDeliveryArea] = useState('central')
  const [streetAddress, setStreetAddress] = useState('')
  const [isDefault, setIsDefault] = useState(true)
  const [addrNotice, setAddrNotice] = useState<{ tone: Tone; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const refreshAddresses = useCallback(async () => {
    const res = await listAddressesAction()
    if (res.ok) setAddresses(res.data)
  }, [])

  useEffect(() => {
    if (active === 'addresses') {
      void refreshAddresses()
    }
  }, [active, refreshAddresses])

  if (active === 'orders')
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>My orders</h2>
            <p>Review active and completed orders.</p>
          </div>
          <button className="primary" onClick={() => go('orders')}>
            Open order history
          </button>
        </div>
      </section>
    )
  if (active === 'tracking')
    return (
      <section className="ws-panel">
        <h2>Track an order</h2>
        <p>See the latest status recorded for every Meatigo order.</p>
        <button className="primary" onClick={() => go('tracking')}>
          Open tracking
        </button>
      </section>
    )
  if (active === 'favorites')
    return (
      <section className="ws-panel">
        <h2>Saved favorites</h2>
        <p>Return to your favorite cuts, catches, and farm products.</p>
        <button className="primary" onClick={() => go('favorites')}>
          View favorites
        </button>
      </section>
    )
  if (active === 'addresses')
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Saved addresses</h2>
            <p>Save Phnom Penh delivery details for faster checkout.</p>
          </div>
          <button className="primary" onClick={() => setShowAddForm((v) => !v)}>
            {showAddForm ? 'Close form' : 'Add address'}
          </button>
        </div>
        {addrNotice && (
          <Notice title="Addresses" tone={addrNotice.tone}>
            {addrNotice.text}
          </Notice>
        )}
        {showAddForm && (
          <form
            className="ws-form"
            style={{ marginBottom: 24 }}
            onSubmit={(event) => {
              event.preventDefault()
              setAddrNotice(null)
              startTransition(async () => {
                const res = await saveAddressAction({
                  label: addrLabel,
                  recipientName,
                  phone: addrPhone,
                  deliveryArea,
                  streetAddress,
                  isDefault,
                })
                if (!res.ok) {
                  setAddrNotice({ tone: 'danger', text: res.message })
                  return
                }
                setStreetAddress('')
                setShowAddForm(false)
                setAddrNotice({ tone: 'success', text: 'Delivery address saved.' })
                await refreshAddresses()
              })
            }}
          >
            <div>
              <label>
                Label
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Home or Office"
                />
              </label>
              <label>
                Recipient name
                <input
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Recipient full name"
                />
              </label>
            </div>
            <div>
              <label>
                Phone number
                <input
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="+855 ..."
                />
              </label>
              <label>
                Delivery zone
                <select value={deliveryArea} onChange={(e) => setDeliveryArea(e.target.value)}>
                  <option value="central">Central Phnom Penh</option>
                  <option value="outer">Outer Phnom Penh &amp; Kandal</option>
                </select>
              </label>
            </div>
            <label>
              Street, Sangkat, Khan
              <input
                required
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="House #12, Street 240, Daun Penh"
              />
            </label>
            <label className="ws-check">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
              />
              <span>
                <b>Set as default checkout address</b>
              </span>
            </label>
            <button className="primary" type="submit" disabled={isPending}>
              {isPending ? 'Saving…' : 'Save address'}
            </button>
          </form>
        )}
        {addresses.length === 0 ? (
          <EmptyState
            title="No saved addresses"
            text="Your saved Phnom Penh delivery addresses will appear here."
            action={!showAddForm ? 'Add address' : undefined}
            onAction={() => setShowAddForm(true)}
          />
        ) : (
          <div className="ws-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Recipient</th>
                  <th>Address</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {addresses.map((addr) => (
                  <tr key={addr.id}>
                    <td>
                      <b>{addr.label}</b>{' '}
                      {addr.isDefault && <Badge tone="success">Default</Badge>}
                    </td>
                    <td>
                      {addr.recipientName}
                      <small>{addr.phone}</small>
                    </td>
                    <td>
                      {addr.streetAddress}
                      <small>{addr.deliveryArea}</small>
                    </td>
                    <td>
                      <button
                        className="ws-link ws-danger-text"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await deleteAddressAction(addr.id)
                            await refreshAddresses()
                          })
                        }
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )

  return (
    <div className="ws-grid">
      <section className="ws-panel">
        <h2>Account details</h2>
        {profileNotice && (
          <Notice
            title={profileNotice.tone === 'danger' ? 'Update failed' : 'Profile saved'}
            tone={profileNotice.tone}
          >
            {profileNotice.text}
          </Notice>
        )}
        <form
          className="ws-form"
          onSubmit={(event) => {
            event.preventDefault()
            setProfileNotice(null)
            startTransition(async () => {
              const res = await updateProfileAction({ fullName, phone })
              if (!res.ok) {
                setProfileNotice({ tone: 'danger', text: res.message })
                return
              }
              onUserUpdate(res.user)
              setProfileNotice({ tone: 'success', text: 'Your account profile has been saved.' })
            })
          }}
        >
          <label>
            Full name
            <input
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
            />
          </label>
          <label>
            Email address
            <input type="email" value={currentUser.email} disabled readOnly />
          </label>
          <label>
            Phone number
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+855 ..."
            />
          </label>
          <button className="primary" type="submit" disabled={isPending}>
            {isPending ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </section>
      <section className="ws-panel">
        <h2>Quick actions</h2>
        <div className="ws-quick">
          <button onClick={() => go('category/Salmon')}>
            Shop products <span>→</span>
          </button>
          <button onClick={() => go('orders')}>
            View orders <span>→</span>
          </button>
          <button onClick={() => go('favorites')}>
            Favorites <span>→</span>
          </button>
          <button onClick={() => go('tracking')}>
            Track an order <span>→</span>
          </button>
        </div>
      </section>
    </div>
  )
}

function OrderFlow() {
  const stages = [
    'Placed',
    'Supplier confirms',
    'Preparing',
    'Delivery arranged',
    'Delivered',
    'Completed',
  ]
  return (
    <div className="ws-order-flow">
      {stages.map((stage, index) => (
        <div key={stage} className={index === 0 ? 'active' : ''}>
          <span>{index + 1}</span>
          <b>{stage}</b>
          {index === 1 && <small>Supplier accepts or reports out of stock</small>}
          {index === 0 && <small>Customer may request cancellation</small>}
        </div>
      ))}
    </div>
  )
}
