import './image-fallback'
'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import productsData from './products.json'
import farmsData from './farms.json'
import { currentUserAction } from './auth-actions'
import { AuthExperience, RoleWorkspace } from './role-workspaces'
import type { AppUserView } from '@/lib/auth-types'
import {
  createReviewAction,
  listFavoriteProductIdsAction,
  listOrdersAction,
  listReviewsAction,
  placeOrderAction,
  toggleFavoriteAction,
  type OrderView,
  type ReviewView,
} from './marketplace-actions'
import KhqrPayment from './KhqrPayment'
import { getLang, setLang, t, type Lang } from './i18n'
import { cancelMembershipAction, myMembershipAction, subscribeMembershipAction } from './membership-actions'

const liveBlueCrabs = '/imports/1-dozen-live-blue-crabs-1.jpg'
const tigerPrawns = '/imports/images-1.jpg'
const liveBlueCrabsThumb = '/imports/1-dozen-live-blue-crabs-1-1.jpg'
const liveBlueCrabsMain = '/imports/1-dozen-live-blue-crabs-1-2.jpg'
const tigerPrawnsThumb = '/imports/images-2.jpg'
const tigerPrawnsMain = '/imports/images-3.jpg'
const shrimpCategoryImage = '/imports/shrimp.jpg'
const crabCategoryImage = '/imports/DSC_8622_Catch-of-the-day-scaled-1200x0-c-default.jpg'
const cleanedSquidCard = '/imports/cleaned-squid.png'
const beefCategoryImage = '/imports/l-intro-1686588353.jpg'
const porkCategoryImage = '/imports/shutterstock_1065173729-scaled.jpg'
const bloodCocklesCard = '/imports/images__1_.jpg'
const greenMusselsCard = '/imports/images__2_.jpg'
const freshClamsCard = '/imports/images__3_.jpg'
const seaMackerelCard = '/imports/images__4_.jpg'
const bloodCocklesThumb = '/imports/images__1_-1.jpg'
const bloodCocklesMain = '/imports/images__1_-2.jpg'

type Product = {
  id: number
  name: string
  category: string
  group: string
  price: number
  oldPrice?: number
  size: string
  stock: boolean
  image: string
  description: string
  tags: string[]
  farm: string
  location: string
  province: string
  sellerType: string
  organic: boolean
  harvestDate: string
  batch: string
  imported?: boolean
  countryOfOrigin?: string
  condition?: string
  packingDate?: string
  bestBeforeDate?: string
  storageTemperature?: string
  supplierName?: string
  priceUnit?: string
}
type CartItem = { id: number; qty: number }
type SimulatedOrderItem = {
  id: number
  name: string
  qty: number
  unitPrice: number
  lineTotal: number
}
type SimulatedOrder = {
  id: string
  items: SimulatedOrderItem[]
  estimatedTotal: number
  deliveryMethod: string
  address: string
  deliverySlot: string
  paymentMethod: 'KHQR' | 'ABA' | 'WING' | 'COD'
  timestamp: string
  status?: string
  statusHistory?: Array<{ status: string; occurredAt: string; note?: string }>
  deliveryFee?: number
}
type Route =
  | { page: 'home' }
  | { page: 'category'; category: string }
  | { page: 'product'; id: number }
  | { page: 'info'; title: string }
  | { page: 'auth'; mode: 'Login' | 'Create Account'; admin?: boolean }
  | { page: 'marketplace'; slug: string }

let products = productsData as Product[]
type ProductImageSlot = 'card' | 'thumbnail' | 'main'
const productImageConfig: Record<number, Partial<Record<ProductImageSlot, string>>> = {
  37: { card: liveBlueCrabs, thumbnail: liveBlueCrabsThumb, main: liveBlueCrabsMain },
  39: { card: tigerPrawns, thumbnail: tigerPrawnsThumb, main: tigerPrawnsMain },
  42: { card: cleanedSquidCard },
  44: { card: bloodCocklesCard, thumbnail: bloodCocklesThumb, main: bloodCocklesMain },
  45: { card: greenMusselsCard },
  46: { card: freshClamsCard },
  47: { card: seaMackerelCard },
}
const productImage = (product: Product, slot: ProductImageSlot) =>
  productImageConfig[product.id]?.[slot] ?? product.image
type Farm = {
  id: number
  name: string
  nameKm: string
  sellerType: string
  location: string
  district: string
  province: string
  products: string
  image: string
  story: string
  yearsExperience: string
  licenseNumber: string
  verified: boolean
  deliveryOptions: string[]
  rating: number | null
  importLicenseNumber?: string
  countriesOfOrigin?: string[]
  coldStorageDetails?: string
  certifications?: string[]
}
const farms = farmsData as Farm[]
const navGroups = {
  'Red Meat': ['Beef', 'Pork'],
  Poultry: ['Chicken', 'Duck'],
  Fish: ['Salmon'],
  Seafood: ['Shrimp / Prawn', 'Crab', 'Squid', 'Spiny Lobster', 'Shellfish', 'Sea Fish'],
}
const extraCategories: string[] = []

const Icon = ({ name, size = 20 }: { name: string; size?: number }) => {
  const paths: Record<string, React.ReactNode> = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
      </>
    ),
    cart: (
      <>
        <path d="M3 4h2l2 11h11l2-7H7" />
        <circle cx="9" cy="20" r="1" />
        <circle cx="18" cy="20" r="1" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
    close: (
      <>
        <path d="m5 5 14 14M19 5 5 19" />
      </>
    ),
    chevron: (
      <>
        <path d="m8 10 4 4 4-4" />
      </>
    ),
    truck: (
      <>
        <path d="M3 6h11v11H3zM14 10h4l3 4v3h-7z" />
        <circle cx="7" cy="19" r="2" />
        <circle cx="18" cy="19" r="2" />
      </>
    ),
    tag: (
      <>
        <path d="M4 4h7l9 9-7 7-9-9z" />
        <circle cx="8" cy="8" r="1" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </>
    ),
    headset: (
      <>
        <path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14v4h3v-6H4M20 14v4h-3v-6h3M17 18c0 2-2 3-5 3" />
      </>
    ),
    minus: <path d="M6 12h12" />,
    plus: <path d="M12 6v12M6 12h12" />,
    trash: (
      <>
        <path d="M5 7h14M9 7V4h6v3M8 10v8M12 10v8M16 10v8M6 7l1 14h10l1-14" />
      </>
    ),
    arrow: <path d="m9 18 6-6-6-6" />,
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </>
    ),
    phone: <path d="M7 3H4c0 9 7 16 16 16v-3l-4-2-2 2c-3-1-5-3-6-6l2-2z" />,
    heart: (
      <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.5 1-1a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    star: <path d="m12 2.8 2.8 5.7 6.3.9-4.5 4.4 1.1 6.2-5.7-3-5.7 3 1.1-6.2-4.5-4.4 6.3-.9Z" />,
  }
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function readRoute(): Route {
  if (typeof window === 'undefined') return { page: 'home' }
  const hash = window.location.hash.slice(1)
  if (hash.startsWith('product/')) return { page: 'product', id: Number(hash.split('/')[1]) }
  if (hash.startsWith('category/'))
    return { page: 'category', category: decodeURIComponent(hash.split('/').slice(1).join('/')) }
  if (hash === 'login') return { page: 'auth', mode: 'Login' }
  if (hash === 'admin-login') return { page: 'auth', mode: 'Login', admin: true }
  if (hash === 'register') return { page: 'auth', mode: 'Create Account' }
  if (
    [
      'membership',
      'farmers',
      'seller',
      'customer',
      'admin',
      'checkout',
      'order-confirmation',
      'orders',
      'tracking',
      'favorites',
    ].includes(hash) ||
    hash.startsWith('farm/')
  )
    return { page: 'marketplace', slug: hash }
  if (['contact', 'delivery', 'refund'].includes(hash)) {
    return {
      page: 'info',
      title:
        hash === 'contact'
          ? 'Contact Us'
          : hash === 'delivery'
            ? 'Delivery Information'
            : 'Refund Policy',
    }
  }
  return { page: 'home' }
}

const go = (hash = '') => {
  window.location.hash = hash
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
const money = (n: number) => `$${n.toFixed(2)}`

function App({ initialProducts }: { initialProducts?: Product[] }) {
  if (initialProducts?.length) products = initialProducts
  const [route, setRoute] = useState<Route>({ page: 'home' })
  const [cart, setCart] = useState<CartItem[]>([])
  const [drawer, setDrawer] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [lang, setLangState] = useState<Lang>(getLang())
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('meatigo-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('meatigo-theme', theme)
    } catch {
      /* private mode: the choice just is not remembered */
    }
  }, [theme])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const searchRef = useRef<HTMLElement>(null)
  const closeSearch = () => {
    setSearchOpen(false)
    setSearch('')
  }
  useEffect(() => {
    const onOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])
  const [tier, setTier] = useState('')
  const [orders, setOrders] = useState<SimulatedOrder[]>([])
  const [storageReady, setStorageReady] = useState(false)
  const [currentUser, setCurrentUser] = useState<AppUserView | null>(null)
  useEffect(() => {
    const adminGate = route.page === 'marketplace' && route.slug === 'admin' && !currentUser
    document.body.classList.toggle('auth-full', route.page === 'auth' || adminGate)
    return () => document.body.classList.remove('auth-full')
  }, [route, currentUser])
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set())
  const [persistedOrders, setPersistedOrders] = useState<OrderView[]>([])
  const [feedback, setFeedback] = useState('')

  const notify = (message: string) => {
    setFeedback(message)
    window.setTimeout(() => setFeedback(''), 3200)
  }

  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    onHash()
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    try {
      const storedCart: unknown = JSON.parse(localStorage.getItem('meatigo-cart') || '[]')
      setCart(
        Array.isArray(storedCart)
          ? storedCart.filter(
              (item): item is CartItem =>
                typeof item?.id === 'number' &&
                typeof item?.qty === 'number' &&
                item.qty > 0 &&
                products.some((product) => product.id === item.id),
            )
          : [],
      )
      setTier(localStorage.getItem('meatigo-tier') || '')
      void myMembershipAction().then((r) => {
        if (r.ok) {
          setTier(r.data.tier || '')
          if (r.data.tier) localStorage.setItem('meatigo-tier', r.data.tier)
          else localStorage.removeItem('meatigo-tier')
        }
      })
      const storedOrders: unknown = JSON.parse(localStorage.getItem('meatigo-orders') || '[]')
      setOrders(
        Array.isArray(storedOrders)
          ? storedOrders.filter(
              (order): order is SimulatedOrder =>
                typeof order?.id === 'string' && Array.isArray(order?.items),
            )
          : [],
      )
    } catch {
      setCart([])
    }
    setStorageReady(true)
    currentUserAction()
      .then(setCurrentUser)
      .catch(() => setCurrentUser(null))
  }, [])
  useEffect(() => {
    if (!currentUser) {
      setFavoriteIds(new Set())
      setPersistedOrders([])
      return
    }
    listFavoriteProductIdsAction().then((result) => {
      if (result.ok) setFavoriteIds(new Set(result.data))
    })
    listOrdersAction().then((result) => {
      if (result.ok) setPersistedOrders(result.data)
    })
  }, [currentUser])
  useEffect(() => {
    if (storageReady) localStorage.setItem('meatigo-cart', JSON.stringify(cart))
  }, [cart, storageReady])
  useEffect(() => {
    if (storageReady) localStorage.setItem('meatigo-orders', JSON.stringify(orders))
  }, [orders, storageReady])

  const count = cart.reduce((n, x) => n + x.qty, 0)
  const subtotal = cart.reduce(
    (sum, x) => sum + (products.find((p) => p.id === x.id)?.price || 0) * x.qty,
    0,
  )
  const discountRate =
    tier === 'Bronze' ? 0.05 : tier === 'Silver' ? 0.1 : tier === 'Gold' ? 0.15 : 0
  const discount = subtotal * discountRate
  const add = (id: number, qty = 1) => {
    setCart((current) =>
      current.some((x) => x.id === id)
        ? current.map((x) => (x.id === id ? { ...x, qty: x.qty + qty } : x))
        : [...current, { id, qty }],
    )
    setDrawer(true)
    notify(`${products.find((product) => product.id === id)?.name ?? 'Item'} added to your cart.`)
  }
  const updateQty = (id: number, qty: number) =>
    setCart((c) =>
      qty < 1 ? c.filter((x) => x.id !== id) : c.map((x) => (x.id === id ? { ...x, qty } : x)),
    )
  const completeOrder = (order: SimulatedOrder) => {
    setOrders((current) => [order, ...current])
    setCart([])
    setDrawer(false)
    go('order-confirmation')
  }
  const toggleFavorite = async (productId: number) => {
    if (!currentUser) {
      go('login')
      return
    }
    const result = await toggleFavoriteAction(productId)
    if (result.ok) {
      setFavoriteIds((current) => {
        const next = new Set(current)
        if (result.data.active) next.add(productId)
        else next.delete(productId)
        return next
      })
    }
  }
  const suggestions =
    search.length > 1
      ? products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())).slice(0, 6)
      : []
  const activeNav = (
    item: 'home' | 'shop' | 'membership' | 'promotions' | 'farmers' | 'contact',
  ) => {
    if (item === 'home') return route.page === 'home'
    if (item === 'shop') return route.page === 'category' || route.page === 'product'
    if (item === 'membership') return route.page === 'marketplace' && route.slug === 'membership'
    if (item === 'promotions') return route.page === 'category' && route.category === 'Promotion'
    if (item === 'farmers')
      return (
        route.page === 'marketplace' && (route.slug === 'farmers' || route.slug.startsWith('farm/'))
      )
    return route.page === 'info' && route.title === 'Contact Us'
  }

  return (
    <div className="app">
      <header className={`sh ${scrolled ? 'scrolled' : ''} ${searchOpen ? 'search-open' : ''}`} ref={searchRef}>
        <div className="sh-bar">
          <div className="sh-left">
            <button className="sh-burger" onClick={() => setMobile(true)} aria-label="Open menu">
              <Icon name="menu" size={20} />
            </button>
            <button className="sh-logo" onClick={() => go()} aria-label="Meatigo home">
              <BrandLogo />
            </button>
          </div>
          <nav className="sh-nav" aria-label="Main navigation">
            <button className={activeNav('home') ? 'active' : ''} onClick={() => go()}>
              {t('Home')}
            </button>
            <div className={`sh-menu ${activeNav('shop') ? 'active' : ''}`}>
              <button aria-haspopup="true" onClick={() => go('category/Red Meat')}>
                {t('Shop')} <Icon name="chevron" size={12} />
              </button>
              <div className="sh-drop">
                {Object.entries(navGroups).map(([group, cats]) => (
                  <div key={group}>
                    <strong>{group}</strong>
                    {cats.map((cat) => (
                      <button key={cat} onClick={() => go(`category/${encodeURIComponent(cat)}`)}>
                        {cat}
                      </button>
                    ))}
                  </div>
                ))}
                {extraCategories.length > 0 && (
                  <div>
                    {extraCategories.map((cat) => (
                      <button key={cat} onClick={() => go(`category/${encodeURIComponent(cat)}`)}>
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button className={activeNav('membership') ? 'active' : ''} onClick={() => go('membership')}>
              {t('Membership')}
            </button>
            <button className={activeNav('promotions') ? 'active' : ''} onClick={() => go('category/Promotion')}>
              {t('Promotions')}
            </button>
            <button className={activeNav('farmers') ? 'active' : ''} onClick={() => go('farmers')}>
              {t('Farmers')}
            </button>
            <button className={activeNav('contact') ? 'active' : ''} onClick={() => go('contact')}>
              {t('Contact Us')}
            </button>
          </nav>
          <div className="sh-tools">
            <button
              className={`sh-icon sh-search-trigger ${searchOpen ? 'active' : ''}`}
              onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
              aria-label={searchOpen ? 'Close search' : 'Open search'}
              aria-expanded={searchOpen}
              title="Search"
            >
              <Icon name="search" size={18} />
            </button>
            <button
              className="sh-icon sh-heart"
              onClick={() => go(currentUser ? 'favorites' : 'login')}
              aria-label={`Favorites, ${favoriteIds.size} saved`}
              title="Saved items"
            >
              <span className="sh-icon-wrap">
                <Icon name="heart" size={18} />
                {favoriteIds.size > 0 && <span className="sh-count">{favoriteIds.size}</span>}
              </span>
            </button>
            <button
              className="sh-icon sh-cart"
              onClick={() => setDrawer(true)}
              aria-label={`Shopping Cart with ${count} items, ${money(subtotal)}`}
              title={`Cart (${money(subtotal)})`}
            >
              <span className="sh-icon-wrap">
                <Icon name="cart" size={18} />
                {count > 0 && <span className="sh-count">{count}</span>}
              </span>
            </button>
            <button
              className="sh-lang"
              onClick={() => {
                const next: Lang = lang === 'en' ? 'km' : 'en'
                setLang(next)
                setLangState(next)
              }}
              aria-label={lang === 'en' ? 'ប្តូរទៅភាសាខ្មែរ' : 'Switch to English'}
              title={lang === 'en' ? 'ភាសាខ្មែរ' : 'English'}
            >
              {lang === 'en' ? 'EN' : 'ខ្មែរ'}
            </button>
            <button
              className="sh-icon sh-theme"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
                </svg>
              )}
            </button>
            <button
              className="sh-icon sh-account"
              onClick={() => go(currentUser ? currentUser.accountType : 'login')}
              aria-label={currentUser ? `Open account for ${currentUser.fullName}` : 'Open My Account'}
              title={currentUser?.fullName || 'My Account'}
            >
              <Icon name="user" size={18} />
            </button>
          </div>
        </div>
        {searchOpen && (
          <div className="sh-search-panel">
            <div className="sh-search-panel-inner">
              <form
                className="sh-search-form"
                role="search"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (suggestions[0]) {
                    go(`product/${suggestions[0].id}`)
                    closeSearch()
                  }
                }}
              >
                <span className="sh-search-lead" aria-hidden="true">
                  <Icon name="search" size={17} />
                </span>
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') closeSearch()
                  }}
                  placeholder="Search meat, seafood, farm..."
                  aria-label="Search products"
                />
                {search && (
                  <button
                    type="button"
                    className="sh-search-clear"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className="sh-search-close"
                  onClick={closeSearch}
                  aria-label="Close search"
                >
                  <Icon name="close" size={18} />
                </button>
              </form>
              {suggestions.length > 0 && (
                <div className="sh-suggest" role="listbox" aria-label="Search suggestions">
                  {suggestions.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        go(`product/${p.id}`)
                        closeSearch()
                      }}
                    >
                      <img src={p.image} alt="" />
                      <span className="sh-suggest-copy">
                        <strong>{p.name}</strong>
                        <small>{money(p.price)}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {search.trim().length > 1 ? (
        <SearchResults query={search} add={add} clear={() => setSearch('')} />
      ) : (
        <>
          {route.page === 'home' && <Home add={add} />}
          {route.page === 'category' && <CategoryPage category={route.category} add={add} />}
          {route.page === 'product' && (
            <ProductPage
              product={products.find((p) => p.id === route.id)}
              add={add}
              currentUser={currentUser}
              favorite={favoriteIds.has(route.id)}
              onToggleFavorite={toggleFavorite}
            />
          )}
          {route.page === 'info' && <InfoPage title={route.title} />}
          {route.page === 'auth' && (
            <AuthPage mode={route.mode} admin={route.admin} onAuthenticated={setCurrentUser} />
          )}
          {route.page === 'marketplace' && (
            <MarketplacePage
              slug={route.slug}
              tier={tier}
              setTier={setTier}
              currentUser={currentUser}
              onAuthChange={setCurrentUser}
              cart={cart}
              add={add}
              estimatedTotal={subtotal - discount}
              orders={orders}
              persistedOrders={persistedOrders}
              favorites={favoriteIds}
              onToggleFavorite={toggleFavorite}
              onOrderComplete={completeOrder}
            />
          )}
        </>
      )}
      <Footer />
      {feedback && (
        <div className="action-toast" role="status" aria-live="polite">
          {feedback}
        </div>
      )}

      {drawer && (
        <>
          <div className="overlay" onClick={() => setDrawer(false)} />
          <aside className="drawer">
            <div className="drawer-head">
              <div>
                <small>YOUR SHOPPING BAG</small>
                <strong>Cart ({count})</strong>
              </div>
              <button onClick={() => setDrawer(false)} aria-label="Close cart">
                <Icon name="close" size={25} />
              </button>
            </div>
            {cart.length === 0 ? (
              <div className="empty-cart">
                <div className="empty-icon">
                  <Icon name="cart" size={40} />
                </div>
                <h2>Your cart is currently empty</h2>
                <p>Discover fresh essentials and fill your basket.</p>
                <button className="primary" onClick={() => setDrawer(false)}>
                  Continue Shopping
                </button>
              </div>
            ) : (
              <div className="cart-content">
                <div className="delivery-progress">
                  <div>
                    <Icon name="truck" />
                    <span>
                      {tier
                        ? `${tier} member · ${tier === 'Gold' ? 'Unlimited' : tier === 'Silver' ? '2' : '1'} free deliveries remaining`
                        : subtotal >= 30
                          ? 'You unlocked free Phnom Penh delivery!'
                          : `You're ${money(30 - subtotal)} away from free delivery`}
                    </span>
                  </div>
                  <div className="track">
                    <i style={{ width: `${Math.min(100, subtotal / 0.3)}%` }} />
                  </div>
                </div>
                <div className="cart-items">
                  {cart.map((item) => {
                    const p = products.find((x) => x.id === item.id)!
                    return (
                      <div className="cart-item" key={p.id}>
                        <img src={p.image} alt={p.name} />
                        <div>
                          <strong>{p.name}</strong>
                          <small>{p.size}</small>
                          <span>{money(p.price)}</span>
                          <div className="cart-controls">
                            <button onClick={() => updateQty(p.id, item.qty - 1)}>
                              <Icon name="minus" size={14} />
                            </button>
                            <b>{item.qty}</b>
                            <button onClick={() => updateQty(p.id, item.qty + 1)}>
                              <Icon name="plus" size={14} />
                            </button>
                            <button className="remove" onClick={() => updateQty(p.id, 0)}>
                              <Icon name="trash" size={17} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="cart-total">
                  {tier && (
                    <>
                      <span className="member-pill">{tier} MEMBER</span>
                      <div>
                        <span>Member discount ({discountRate * 100}%)</span>
                        <strong>−{money(discount)}</strong>
                      </div>
                    </>
                  )}
                  <div>
                    <span>Estimated total</span>
                    <strong>{money(subtotal - discount)}</strong>
                  </div>
                  <small>
                    Final price confirmed after weighing. Delivery calculated at checkout.
                  </small>
                  <button
                    className="primary"
                    onClick={() => {
                      setDrawer(false)
                      go('checkout')
                    }}
                  >
                    {t('Proceed to Checkout')}
                  </button>
                  <button className="text-btn" onClick={() => setDrawer(false)}>
                    Continue Shopping
                  </button>
                </div>
              </div>
            )}
          </aside>
        </>
      )}

      {mobile && (
        <>
          <div className="overlay" onClick={() => setMobile(false)} />
          <aside className="mobile-drawer">
            <div className="drawer-head">
              <span className="logo">
                <BrandLogo />
              </span>
              <button onClick={() => setMobile(false)}>
                <Icon name="close" />
              </button>
            </div>
            <button
              onClick={() => {
                go()
                setMobile(false)
              }}
            >
              {t('Home')}
            </button>
            <span className="mobile-section-label">{t('Shop')}</span>
            {Object.entries(navGroups).map(([group, cats]) => (
              <details key={group}>
                <summary>
                  {group}
                  <Icon name="chevron" />
                </summary>
                {cats.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      go(`category/${cat}`)
                      setMobile(false)
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </details>
            ))}
            {extraCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  go(`category/${cat}`)
                  setMobile(false)
                }}
              >
                {cat}
              </button>
            ))}
            <span className="mobile-section-label">Explore</span>
            <button
              onClick={() => {
                go('membership')
                setMobile(false)
              }}
            >
              {t('Membership')}
            </button>
            <button
              onClick={() => {
                go('category/Promotion')
                setMobile(false)
              }}
            >
              {t('Promotions')}
            </button>
            <button
              onClick={() => {
                go('farmers')
                setMobile(false)
              }}
            >
              {t('Farmers')}
            </button>
            <button
              onClick={() => {
                go('contact')
                setMobile(false)
              }}
            >
              {t('Contact Us')}
            </button>
            <span className="mobile-section-label">Account</span>
            <button
              onClick={() => {
                go(currentUser ? currentUser.accountType : 'login')
                setMobile(false)
              }}
            >
              {currentUser ? currentUser.fullName : 'My Account'}
            </button>
            <button
              onClick={() => {
                go(currentUser ? 'favorites' : 'login')
                setMobile(false)
              }}
            >
              Favorites ({favoriteIds.size})
            </button>
          </aside>
        </>
      )}
    </div>
  )
}

function SectionTitle({
  title,
  subtitle,
  link,
}: {
  title: string
  subtitle?: string
  link?: string
}) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
      </div>
      {link && (
        <button onClick={() => go(`category/${link}`)}>
          View all <Icon name="arrow" size={17} />
        </button>
      )}
    </div>
  )
}

function ProductCard({ product, add }: { product: Product; add: (id: number) => void }) {
  const openProduct = () => go(`product/${product.id}`)
  return (
    <article
      className="product-card clickable-card"
      role="link"
      tabIndex={0}
      onClick={openProduct}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          openProduct()
        }
      }}
    >
      <button className="product-image" onClick={() => go(`product/${product.id}`)}>
        {(product.oldPrice || product.organic) && (
          <div className="product-badges-top">
            {product.oldPrice && <span className="badge">Promotion</span>}
            {product.organic && (
              <span className="organic-badge">
                <LeafIcon /> Organic
              </span>
            )}
          </div>
        )}
        {(product.imported || !product.stock) && (
          <div className="product-badges-bottom">
            {product.imported && (
              <span className="imported-badge">Imported · {product.countryOfOrigin}</span>
            )}
            {!product.stock && <span className="stock-badge">Out Of Stock</span>}
          </div>
        )}
        <img
          src={
            product.id === 51
              ? '/products/salmon-steak-portions.png'
              : product.id === 52
                ? '/products/salmon-fillet-portions.png'
                : productImage(product, 'card')
          }
          alt={product.name}
          loading="lazy"
        />
      </button>
      <div className="product-info">
        <small>
          {product.farm} · {product.location}
        </small>
        <button className="product-name" onClick={() => go(`product/${product.id}`)}>
          {product.name}
        </button>
        <div className="price">
          {product.oldPrice && <del>{money(product.oldPrice)}</del>}
          <strong>{money(product.price)}/kg</strong>
          <span className="khr">៛{Math.round(product.price * 4100).toLocaleString()}</span>
        </div>
        <button
          className="add-btn"
          disabled={!product.stock}
          onClick={(e) => {
            e.stopPropagation()
            add(product.id)
          }}
        >
          {product.stock ? (
            <>
              <Icon name="cart" size={18} /> {t('Add to Cart')}
            </>
          ) : (
            'Out Of Stock'
          )}
        </button>
      </div>
    </article>
  )
}

function SearchResults({
  query,
  add,
  clear,
}: {
  query: string
  add: (id: number) => void
  clear: () => void
}) {
  const normalized = query.trim().toLowerCase()
  const matches = products.filter((p) =>
    [p.name, p.category, p.group, p.farm, p.province, p.sellerType].some((value) =>
      value.toLowerCase().includes(normalized),
    ),
  )
  return (
    <main className="page-main search-results-page">
      <div className="page-hero">
        <div className="shell">
          <span>LIVE SEARCH</span>
          <h1>Search results</h1>
          <p>
            {matches.length} {matches.length === 1 ? 'product' : 'products'} matching “
            {query.trim()}”
          </p>
        </div>
      </div>
      <section className="shell collection">
        <div className="search-results-toolbar">
          <span>Results update as you type.</span>
          <button className="secondary" onClick={clear}>
            Clear search
          </button>
        </div>
        {matches.length > 0 ? (
          <div className="product-grid collection-grid">
            {matches.map((product) => (
              <ProductCard key={product.id} product={product} add={add} />
            ))}
          </div>
        ) : (
          <div className="no-results">
            <h2>No products found</h2>
            <p>Try a product type, category, farm, or province.</p>
            <button className="primary" onClick={clear}>
              View all products
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

function ProductRow({
  title,
  filter,
  add,
}: {
  title: string
  filter: (p: Product) => boolean
  add: (id: number) => void
}) {
  return (
    <section className="section shell">
      <SectionTitle title={title} link={title === 'Premium Salmon' ? 'Salmon' : title} />
      <div className="product-grid">
        {products
          .filter(filter)
          .slice(0, 4)
          .map((p) => (
            <ProductCard key={p.id} product={p} add={add} />
          ))}
      </div>
    </section>
  )
}

const categoryImages: Record<string, string> = {
  'Red Meat': '',
  Poultry: '/categories/poultry.jpg',
  'Freshwater Fish': '/categories/fish.jpg',
  Seafood: '/categories/seafood.jpg',
}

function CategoryTiles({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="section shell">
      <SectionTitle title={title} subtitle="Traceable Cambodian produce, harvested with care." />
      <div className="category-grid">
        {items.map((item, i) => (
          <button className="category-card" key={item} onClick={() => go(`category/${item}`)}>
            <img src={categoryImages[item]} alt={item} />
            <span>
              <small>Explore collection</small>
              <strong>{item}</strong>
              <i>
                <Icon name="arrow" />
              </i>
            </span>
            <em>{String(i + 1).padStart(2, '0')}</em>
          </button>
        ))}
      </div>
    </section>
  )
}

function CategoryProductBlock({
  title,
  subtitle,
  items,
  add,
}: {
  title: string
  subtitle: string
  items: string[]
  add: (id: number) => void
}) {
  const featured = products.filter((p) => p.group === title).slice(0, 4)
  return (
    <section className="section shell category-product-block">
      <SectionTitle title={title} subtitle={subtitle} link={title} />
      <div className={`category-grid category-grid-${items.length}`}>
        {items.map((item, i) => (
          <button
            className="category-card"
            key={item}
            onClick={() => go(`category/${encodeURIComponent(item)}`)}
          >
            <img
              src={
                item === 'Beef'
                  ? beefCategoryImage
                  : item === 'Pork'
                    ? porkCategoryImage
                    : item === 'Duck'
                      ? '/categories/duck.png'
                      : item === 'Squid'
                        ? '/categories/squid.png'
                        : item === 'Shrimp / Prawn'
                          ? shrimpCategoryImage
                          : item === 'Crab'
                            ? crabCategoryImage
                            : categoryImages[title]
              }
              alt={`${item} category`}
            />
            <span>
              <small>Explore {title}</small>
              <strong>{item === 'Shrimp / Prawn' ? 'Shrimp' : item}</strong>
              <i>
                <Icon name="arrow" />
              </i>
            </span>
            <em>{String(i + 1).padStart(2, '0')}</em>
          </button>
        ))}
      </div>
      <div className="product-grid">
        {featured.map((p) => (
          <ProductCard key={p.id} product={p} add={add} />
        ))}
      </div>
    </section>
  )
}

function Banner({
  children,
  tone = 'blue',
}: {
  children: React.ReactNode
  tone?: 'blue' | 'green' | 'amber'
}) {
  return (
    <section className={`banner banner-${tone}`}>
      <div className="shell">
        <span>FRESHNESS, DELIVERED</span>
        <h2>{children}</h2>
        <button onClick={() => go('category/Promotion')}>
          Shop the collection <Icon name="arrow" size={18} />
        </button>
      </div>
    </section>
  )
}

function Home({ add }: { add: (id: number) => void }) {
  return (
    <main>
      <section className="hero">
        <div className="shell hero-inner">
          <div className="hero-copy">
            <h1>
              {t('Eat fresh.')} <em>{t('Support local.')}</em>
            </h1>
            <p>{t('Buy traceable meat and seafood directly from Cambodian farmers, fishermen and trusted local suppliers.')}</p>
            <div className="hero-actions">
              <button className="primary" onClick={() => go('category/Red Meat')}>
                {t('Shop Now')} <Icon name="arrow" />
              </button>
              <button className="secondary" onClick={() => go('seller')}>
                {t('Become a Seller')}
              </button>
            </div>
          </div>
          <HeroShowcase add={add} />
        </div>
      </section>
      <div className="gradient-line" aria-hidden="true" />
      <CategoryProductBlock
        title="Red Meat"
        subtitle="Beef & Pork"
        items={['Beef', 'Pork']}
        add={add}
      />
      <CategoryProductBlock
        title="Poultry"
        subtitle="Chicken & Duck"
        items={['Chicken', 'Duck']}
        add={add}
      />
      <ProductRow title="Premium Salmon" filter={(p) => p.category === 'Salmon'} add={add} />
      <CategoryProductBlock
        title="Seafood"
        subtitle="Shrimp, Crab, Squid & available seafood"
        items={['Shrimp / Prawn', 'Crab', 'Squid']}
        add={add}
      />
      <Membership />
      <TrustStrip />
    </main>
  )
}

function Membership({ tier = '', setTier }: { tier?: string; setTier?: (t: string) => void }) {
  const plans = [
    {
      name: 'Bronze',
      monthlyPrice: 4.99,
      annualPrice: 50.89,
      features: ['5% discount on any product', '1 free delivery per month', 'Member-only deals'],
    },
    {
      name: 'Silver',
      monthlyPrice: 9.99,
      annualPrice: 101.9,
      features: [
        '10% discount on any product',
        '2 free deliveries per month',
        'Free standard delivery',
        'Early access to special offers',
      ],
    },
    {
      name: 'Gold',
      monthlyPrice: 19.99,
      annualPrice: 203.9,
      features: [
        '15% discount on any product',
        'Unlimited standard deliveries',
        'Priority access to new products',
        'Exclusive deals & farm visits',
      ],
    },
  ]
  type SelectedPlan = { name: string; price: number; period: 'month' | 'year' }
  const emptyForm = { fullName: '', email: '', phone: '', address: '' }
  const [annual, setAnnual] = useState(false)
  const [currentTier, setCurrentTier] = useState(tier)
  const [expiresAt, setExpiresAt] = useState('')
  const [cancelMsg, setCancelMsg] = useState('')
  useEffect(() => {
    setCurrentTier(tier)
    if (!tier) return setExpiresAt('')
    void myMembershipAction().then((r) => {
      if (r.ok && r.data.expiresAt) setExpiresAt(r.data.expiresAt)
    })
  }, [tier])
  const cancelPlan = async () => {
    if (!window.confirm('Cancel your membership now? You will lose your discount.')) return
    const r = await cancelMembershipAction()
    if (!r.ok) return setCancelMsg(r.message)
    setCurrentTier('')
    setTier?.('')
    setExpiresAt('')
    localStorage.removeItem('meatigo-tier')
    setCancelMsg('Your membership has been cancelled.')
  }
  const [payOrder, setPayOrder] = useState('')
  const [selectedPlan, setSelectedPlan] = useState<SelectedPlan | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState(false)
  const closeModal = () => {
    setSelectedPlan(null)
    setForm(emptyForm)
    setFormError('')
    setSuccess(false)
  }
  const openModal = (name: string, monthlyPrice: number, annualPrice: number) => {
    setSelectedPlan({
      name,
      price: annual ? annualPrice : monthlyPrice,
      period: annual ? 'year' : 'month',
    })
    setForm(emptyForm)
    setFormError('')
    setSuccess(false)
  }
  const confirmMembership = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedPlan || Object.values(form).some((v) => !v.trim())) {
      setFormError('Please fill in all fields.')
      return
    }
    setFormError('')
    const result = await subscribeMembershipAction(selectedPlan.name, selectedPlan.period)
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    setPayOrder(result.data.orderNo)
  }
  if (payOrder)
    return (
      <KhqrPayment
        orderNo={payOrder}
        onPaid={() => {
          void myMembershipAction().then((r) => {
            if (r.ok && r.data.tier) {
              setCurrentTier(r.data.tier)
              setTier?.(r.data.tier)
              localStorage.setItem('meatigo-tier', r.data.tier)
            }
          })
          setPayOrder('')
          setSuccess(true)
          window.setTimeout(closeModal, 1800)
        }}
        onBack={() => setPayOrder('')}
      />
    )
  return (
    <section className="section membership">
      <div className="shell">
        <SectionTitle title="Membership" subtitle="Save more while supporting local producers." />
        <div className="billing-toggle">
          <button
            className={!annual ? 'active' : ''}
            aria-pressed={!annual}
            onClick={() => setAnnual(false)}
          >
            {t('Monthly')}
          </button>
          <button
            className={annual ? 'active' : ''}
            aria-pressed={annual}
            onClick={() => setAnnual(true)}
          >
            Annual <small>Save 15%</small>
          </button>
        </div>
        {currentTier && (
          <div className="member-bar">
            <span>
              Your plan: <strong>{currentTier}</strong>
              {expiresAt && <> · expires {new Date(expiresAt).toLocaleDateString()}</>}
            </span>
            <button onClick={() => void cancelPlan()}>Cancel membership</button>
          </div>
        )}
        {cancelMsg && <p className="member-note" role="status">{cancelMsg}</p>}
        <div className="plan-grid">
          {plans.map((plan) => (
            <div className="plan" key={plan.name}>
              <div className="plan-icon">
                <PlanIcon name={plan.name} />
              </div>
              <h3>{plan.name}</h3>
              <div className="plan-price">
                <strong>{money(annual ? plan.annualPrice : plan.monthlyPrice)}</strong>
                <span>/{annual ? 'year' : 'month'}</span>
              </div>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <CheckIcon />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <button
                className={currentTier === plan.name ? 'secondary' : 'primary'}
                onClick={() => openModal(plan.name, plan.monthlyPrice, plan.annualPrice)}
              >
                {currentTier === plan.name ? 'Renew plan' : currentTier ? `Switch to ${plan.name}` : `Join ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
      </div>
      {selectedPlan && (
        <div
          className="membership-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <div
            className="membership-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="membership-modal-title"
          >
            <button
              className="membership-modal-close"
              onClick={closeModal}
              aria-label="Close membership form"
            >
              <Icon name="close" />
            </button>
            {success ? (
              <div className="membership-success" role="status">
                <strong>Welcome to Meatigo {selectedPlan.name}!</strong>
                <p>Your membership is now active.</p>
              </div>
            ) : (
              <>
                <span className="eyebrow">MEATIGO MEMBERSHIP</span>
                <h2 id="membership-modal-title">Join {selectedPlan.name}</h2>
                <p className="membership-modal-price">
                  {money(selectedPlan.price)}
                  <span>/{selectedPlan.period}</span>
                </p>
                <form onSubmit={confirmMembership}>
                  <label>
                    Full Name
                    <input
                      value={form.fullName}
                      onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                      autoComplete="name"
                    />
                  </label>
                  <label>
                    Email
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) => setForm({ ...form, email: event.target.value })}
                      autoComplete="email"
                    />
                  </label>
                  <label>
                    Phone Number
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="e.g. 012345678"
                      value={form.phone}
                      onChange={(event) =>
                        setForm({ ...form, phone: event.target.value.replace(/\D/g, '').slice(0, 12) })
                      }
                      autoComplete="tel"
                    />
                  </label>
                  <label>
                    Delivery Address
                    <textarea
                      rows={3}
                      value={form.address}
                      onChange={(event) => setForm({ ...form, address: event.target.value })}
                      autoComplete="street-address"
                    />
                  </label>
                  {formError && (
                    <p className="membership-form-error" role="alert">
                      {formError}
                    </p>
                  )}
                  <button className="primary" type="submit">
                    Confirm Membership
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function TrustStrip() {
  const items = [
    ['truck', 'Cold-Chain Delivery', 'Freshness protected'],
    ['tag', 'Traceable Sources', 'Farm to door records'],
    ['clock', 'ABA Pay (KHQR)', 'Secure local payment'],
    ['headset', '24/7 Support', 'Always here to help'],
  ]
  return (
    <section className="trust">
      <div className="shell trust-grid">
        {items.map(([icon, title, text]) => (
          <div key={title}>
            <i>
              <Icon name={icon} size={28} />
            </i>
            <span>
              <strong>{title}</strong>
              <small>{text}</small>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

function CategoryPage({ category, add }: { category: string; add: (id: number) => void }) {
  const [sort, setSort] = useState('featured')
  const [inStock, setInStock] = useState(false)
  const [organic, setOrganic] = useState(false)
  const [farm, setFarm] = useState('all')
  const [maxPrice, setMaxPrice] = useState(50)
  const matches = useMemo(() => {
    let list = products.filter((p) =>
      category === 'Promotion'
        ? !!p.oldPrice
        : category === 'Chicken'
          ? p.group === 'Poultry' && p.category.includes('Chicken')
          : p.category === category ||
            p.group === category ||
            p.province === category ||
            p.tags.some((t) => t.toLowerCase() === category.toLowerCase()),
    )
    if (!list.length)
      list = products.filter((p) => p.group.toLowerCase().includes(category.toLowerCase()))
    if (inStock) list = list.filter((p) => p.stock)
    if (organic) list = list.filter((p) => p.organic)
    if (farm !== 'all') list = list.filter((p) => p.farm === farm)
    list = list.filter((p) => p.price <= maxPrice)
    if (sort === 'low') list.sort((a, b) => a.price - b.price)
    if (sort === 'high') list.sort((a, b) => b.price - a.price)
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [category, sort, inStock, organic, farm, maxPrice])
  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <button onClick={() => go()}>Home</button>
          <span>/</span>
          <b>{category}</b>
          <h1>{category}</h1>
          <p>Traceable local products, priced per kilogram in USD and KHR.</p>
          <div className="quick-filters">
            <button type="button" className={inStock ? 'on' : ''} onClick={() => setInStock(!inStock)}>
              In stock
            </button>
            <button type="button" className={organic ? 'on' : ''} onClick={() => setOrganic(!organic)}>
              Organic
            </button>
          </div>
        </div>
      </div>
      <section className="shell collection">
        <div className="collection-layout">
        <div className="collection-tools side-filters">
          <h3 className="side-title">{t('Filters')}</h3>
          <span>
            <b>{matches.length}</b> products
          </span>
          <label>
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
            />{' '}
            In stock
          </label>
          <label>
            <input
              type="checkbox"
              checked={organic}
              onChange={(e) => setOrganic(e.target.checked)}
            />{' '}
            Organic
          </label>
          <label>
            Farm{' '}
            <select value={farm} onChange={(e) => setFarm(e.target.value)}>
              <option value="all">All farms</option>
              {farms.map((f) => (
                <option key={f.id}>{f.name}</option>
              ))}
            </select>
          </label>
          <label>
            Up to ${maxPrice}
            <input
              type="range"
              min="5"
              max="50"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
            />
          </label>
          <label>
            Sort{' '}
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Featured</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </label>
        </div>
        <div className="collection-results">
        {matches.length ? (
          <div className="product-grid collection-grid">
            {matches.map((p) => (
              <ProductCard product={p} add={add} key={p.id} />
            ))}
          </div>
        ) : (
          <div className="no-results">
            <h2>No matching products</h2>
            <p>Try widening your filters.</p>
          </div>
        )}
        </div>
        </div>
      </section>
    </main>
  )
}

function ProductTraceability({ product }: { product: Product }) {
  if (product.imported) {
    return (
      <div className="trace-box imported-trace">
        <strong>Import &amp; cold-chain details</strong>
        <span>
          Country of origin <b>{product.countryOfOrigin}</b>
        </span>
        <span>
          Condition <b>{product.condition}</b>
        </span>
        <span>
          Packing date <b>{product.packingDate}</b>
        </span>
        <span>
          Best before <b>{product.bestBeforeDate}</b>
        </span>
        <span>
          Storage <b>{product.storageTemperature}</b>
        </span>
        <span>
          Supplier <b>{product.supplierName}</b>
        </span>
        <span>
          Batch code <b>{product.batch}</b>
        </span>
        <span>
          Price unit <b>{product.priceUnit}</b>
        </span>
      </div>
    )
  }
  return (
    <div className="trace-box">
      <strong>Source traceability</strong>
      <span>
        Farm <b>{product.farm}</b>
      </span>
      <span>
        Location <b>{product.location}, Cambodia</b>
      </span>
      <span>
        Harvest / slaughter <b>{product.harvestDate}</b>
      </span>
      <span>
        Batch <b>{product.batch}</b>
      </span>
    </div>
  )
}

function ProductPage({
  product,
  add,
  currentUser,
  favorite,
  onToggleFavorite,
}: {
  product?: Product
  add: (id: number, qty?: number) => void
  currentUser: AppUserView | null
  favorite: boolean
  onToggleFavorite: (id: number) => void
}) {
  const [qty, setQty] = useState(1)
  if (!product)
    return (
      <main className="page-main">
        <div className="no-results">
          <h1>Product not found</h1>
          <button className="primary" onClick={() => go()}>
            Return home
          </button>
        </div>
      </main>
    )
  const isSalmon = product.category === 'Salmon'
  return (
    <main className="page-main">
      <div className="shell breadcrumbs">
        <button onClick={() => go()}>Home</button>
        <span>/</span>
        <button onClick={() => go(`category/${product.category}`)}>{product.category}</button>
        <span>/</span>
        <b>{product.name}</b>
      </div>
      <section className="shell product-detail">
        <div className="gallery">
          <div className="thumb">
            <img
              src={
                product.id === 51
                  ? '/products/salmon-steak-portions.png'
                  : productImage(product, 'thumbnail')
              }
              alt=""
            />
          </div>
          <div className="main-photo">
            {product.oldPrice && <span className="badge">Promotion</span>}
            {product.imported && (
              <span className="imported-badge">Imported · {product.countryOfOrigin}</span>
            )}
            <img
              src={
                product.id === 51
                  ? '/products/salmon-steak-portions.png'
                  : productImage(product, 'main')
              }
              alt={product.name}
            />
          </div>
        </div>
        <div className="detail-copy">
          <span className="eyebrow">
            {product.group} / {product.category}
          </span>
          <div className="product-title-row">
            <h1>{product.name}</h1>
            <button
              className={`favorite-button ${favorite ? 'active' : ''}`}
              onClick={() => onToggleFavorite(product.id)}
              aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={favorite}
            >
              <Icon name="heart" size={23} />
            </button>
          </div>
          <div className="detail-price">
            {product.oldPrice && <del>{money(product.oldPrice)}</del>}
            <strong>{money(product.price)}/kg</strong>
            <span>≈ ៛{Math.round(product.price * 4100).toLocaleString()}</span>
          </div>
          <div className={`availability ${product.stock ? '' : 'out'}`}>
            <i />
            {product.stock ? 'In stock and ready to deliver' : 'Currently out of stock'}
          </div>
          <p>{product.description}</p>
          {isSalmon && (
            <p>
              <strong>Imported frozen salmon. Final price is confirmed after weighing.</strong>
            </p>
          )}
          <ProductTraceability product={product} />
          <div className="size-box">
            <small>ESTIMATED WEIGHT</small>
            <b>{product.size}</b>
          </div>
          <div className="buy-row">
            <div className="quantity">
              <button onClick={() => setQty(Math.max(1, qty - 1))}>
                <Icon name="minus" />
              </button>
              <b>{qty}</b>
              <button onClick={() => setQty(qty + 1)}>
                <Icon name="plus" />
              </button>
            </div>
            <button
              className="primary"
              disabled={!product.stock}
              onClick={() => add(product.id, qty)}
            >
              {product.stock ? (
                <>
                  <Icon name="cart" /> Add estimated {money(product.price * qty)}
                </>
              ) : (
                'Out Of Stock'
              )}
            </button>
          </div>
          {isSalmon ? (
            <ul>
              <li>
                Thaw in the fridge overnight. Do not refreeze; cook within 24 hours of thawing.
              </li>
              <li>Cooking idea: pan-fried salmon with lime and chili.</li>
              <li>Cooking idea: Cambodian-style salmon sour soup.</li>
            </ul>
          ) : (
            <ul>
              <li>Final price confirmed after weighing; differences are charged or refunded</li>
              <li>Keep refrigerated at 0–4°C or freeze on arrival</li>
              <li>Cook thoroughly and rest before serving</li>
            </ul>
          )}
        </div>
      </section>
      <ReviewsPanel productId={product.id} currentUser={currentUser} />
      <ProductRow
        title="You may also like"
        filter={(p) => p.category === product.category && p.id !== product.id}
        add={add}
      />
    </main>
  )
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} className={star <= rating ? 'filled' : ''}>
          <Icon name="star" size={18} />
        </span>
      ))}
    </span>
  )
}

function ReviewsPanel({
  productId,
  currentUser,
}: {
  productId: number
  currentUser: AppUserView | null
}) {
  const [reviews, setReviews] = useState<ReviewView[]>([])
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [message, setMessage] = useState('')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    listReviewsAction(productId).then((result) => {
      if (result.ok) setReviews(result.data)
    })
  }, [productId])

  const average = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    startTransition(async () => {
      const result = await createReviewAction({ productId, rating, title, comment })
      if (!result.ok) {
        setMessage(result.message)
        return
      }
      setReviews((current) => [result.data, ...current])
      setTitle('')
      setComment('')
      setRating(5)
      setMessage('Thank you. Your review is now live.')
    })
  }

  return (
    <section className="shell reviews-section">
      <div className="reviews-heading">
        <div>
          <span className="eyebrow">CUSTOMER REVIEWS</span>
          <h2>Fresh feedback from Meatigo shoppers</h2>
        </div>
        <div className="review-summary">
          <strong>{average ? average.toFixed(1) : '—'}</strong>
          <span>
            <Stars rating={Math.round(average)} />
            <small>
              {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
            </small>
          </span>
        </div>
      </div>
      <div className="reviews-grid">
        <div className="review-list">
          {reviews.length ? (
            reviews.map((review) => (
              <article className="review-card" key={review.id}>
                <div>
                  <Stars rating={review.rating} />
                  {review.verifiedPurchase && (
                    <span className="verified-review">Verified purchase</span>
                  )}
                </div>
                {review.title && <h3>{review.title}</h3>}
                <p>{review.comment}</p>
                <footer>
                  <strong>{review.reviewerName}</strong>
                  <span>{new Date(review.createdAt).toLocaleDateString()}</span>
                </footer>
              </article>
            ))
          ) : (
            <div className="review-empty">
              <h3>Be the first to review this product</h3>
              <p>Share honest feedback to help other Cambodian shoppers.</p>
            </div>
          )}
        </div>
        <aside className="review-form-card">
          <h3>Write a review</h3>
          {currentUser ? (
            <form onSubmit={submit}>
              <fieldset>
                <legend>Your rating</legend>
                <div className="rating-picker">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      key={value}
                      className={value <= rating ? 'active' : ''}
                      onClick={() => setRating(value)}
                      aria-label={`${value} stars`}
                    >
                      <Icon name="star" size={23} />
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                Review title
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={100}
                  placeholder="What stood out?"
                />
              </label>
              <label>
                Your review
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  minLength={10}
                  maxLength={800}
                  rows={5}
                  placeholder="Tell shoppers about quality, freshness, and delivery."
                  required
                />
              </label>
              {message && (
                <p className="review-message" role="status">
                  {message}
                </p>
              )}
              <button className="primary" type="submit" disabled={isPending}>
                {isPending ? 'Publishing…' : 'Publish review'}
              </button>
            </form>
          ) : (
            <div className="review-signin">
              <p>Sign in to rate a product and share your experience.</p>
              <button className="primary" onClick={() => go('login')}>
                Sign in to review
              </button>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}

function InfoPage({ title }: { title: string }) {
  const [messageSent, setMessageSent] = useState(false)
  const content: Record<string, React.ReactNode> = {
    'Contact Us': (
      <>
        <p>
          We’d love to hear from you. Our customer care team can help with orders, products,
          delivery and account questions.
        </p>
        <div className="contact-cards">
          <div>
            <Icon name="phone" />
            <b>Call us</b>
            <span>+1 (800) 555-0142</span>
          </div>
          <div>
            <Icon name="mail" />
            <b>Email us</b>
            <span>hello@meatigo.com</span>
          </div>
          <div>
            <Icon name="clock" />
            <b>Office hours</b>
            <span>Mon–Fri, 8am–5pm</span>
          </div>
        </div>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault()
            setMessageSent(true)
            event.currentTarget.reset()
          }}
        >
          <div>
            <label>
              First name
              <input required name="firstName" placeholder="Your first name" />
            </label>
            <label>
              Last name
              <input required name="lastName" placeholder="Your last name" />
            </label>
          </div>
          <label>
            Email address
            <input required name="email" type="email" placeholder="you@example.com" />
          </label>
          <label>
            Message
            <textarea required name="message" rows={5} placeholder="How can we help?" />
          </label>
          <button type="submit" className="primary">
            Send Message
          </button>
          {messageSent && (
            <p className="form-success" role="status">
              Thanks—your message has been received. Our team will reply shortly.
            </p>
          )}
        </form>
      </>
    ),
    'Delivery Information': (
      <>
        <p>
          We use temperature-controlled delivery to keep every chilled and frozen item in excellent
          condition. Orders over $120 qualify for free standard delivery.
        </p>
        <h2>Delivery windows</h2>
        <p>
          Choose an available delivery window at checkout. Most orders are delivered within 1–2
          business days. You’ll receive an email once your order is on the way.
        </p>
        <h2>Receiving frozen goods</h2>
        <p>
          Please arrange for someone to receive and refrigerate your order promptly. Check packaging
          before storing your items.
        </p>
      </>
    ),
    'Refund Policy': (
      <>
        <p>
          Your satisfaction matters. If an item arrives damaged, incorrect or not at the expected
          quality, contact us within 24 hours of delivery.
        </p>
        <h2>How to request a refund</h2>
        <p>
          Email our care team with your order number and a clear photo of the affected item.
          Approved refunds are returned to your original payment method within 5–7 business days.
        </p>
        <h2>Non-returnable items</h2>
        <p>
          For food safety, perishable goods cannot be returned unless they are damaged or incorrect
          on arrival.
        </p>
      </>
    ),
  }
  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <button onClick={() => go()}>Home</button>
          <span>/</span>
          <b>{title}</b>
          <h1>{title}</h1>
        </div>
      </div>
      <section className="shell prose">{content[title]}</section>
    </main>
  )
}

function AuthPage({
  mode,
  admin,
  onAuthenticated,
}: {
  mode: 'Login' | 'Create Account'
  admin?: boolean
  onAuthenticated: (user: AppUserView) => void
}) {
  return <AuthExperience mode={mode} admin={admin} onAuthenticated={onAuthenticated} />
}

function ImporterProfileDetails({ farm }: { farm: Farm }) {
  if (farm.sellerType !== 'Importer / Wholesaler') return null
  return (
    <section className="shell importer-profile-details">
      <span className="imported-badge static-badge">Importer / Wholesaler</span>
      <h2>Import compliance &amp; cold storage</h2>
      <dl>
        <div>
          <dt>Import license number</dt>
          <dd>{farm.importLicenseNumber}</dd>
        </div>
        <div>
          <dt>Countries of origin</dt>
          <dd>{farm.countriesOfOrigin?.join(', ')}</dd>
        </div>
        <div>
          <dt>Cold-storage details</dt>
          <dd>{farm.coldStorageDetails}</dd>
        </div>
        <div>
          <dt>Certificates</dt>
          <dd>{farm.certifications?.join(' · ')}</dd>
        </div>
      </dl>
      <label>
        Certificate upload <input type="file" accept=".pdf,.jpg,.jpeg,.png" />
        <small>Prototype upload for food-safety and cold-chain certificates.</small>
      </label>
    </section>
  )
}

const paymentLabels: Record<SimulatedOrder['paymentMethod'], string> = {
  KHQR: 'ABA Pay (KHQR)',
  ABA: 'ABA Pay',
  WING: 'Wing',
  COD: 'Cash on Delivery (COD)',
}

function CheckoutPage({
  cart,
  estimatedTotal,
  onComplete,
  currentUser,
}: {
  cart: CartItem[]
  estimatedTotal: number
  onComplete: (order: SimulatedOrder) => void
  currentUser: AppUserView | null
}) {
  const [deliveryArea, setDeliveryArea] = useState('')
  const [address, setAddress] = useState('')
  const [deliverySlot, setDeliverySlot] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<SimulatedOrder['paymentMethod'] | ''>('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [processing, setProcessing] = useState(false)
  const [pending, setPending] = useState<SimulatedOrder | null>(null)
  const choosePayment = (method: SimulatedOrder['paymentMethod']) => {
    setPaymentMethod(method)
    setErrors((current) => ({ ...current, paymentMethod: '' }))
  }
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!deliveryArea) nextErrors.deliveryArea = 'Choose a delivery area.'
    if (!address.trim()) nextErrors.address = 'Enter your delivery address.'
    if (!deliverySlot) nextErrors.deliverySlot = 'Choose a delivery slot.'
    if (!paymentMethod) nextErrors.paymentMethod = 'Choose a payment method.'
    if (!cart.length) nextErrors.cart = 'Your cart is empty. Add an item before checking out.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setProcessing(true)
    placeOrderAction({
      items: cart.map((item) => ({ productId: item.id, quantity: item.qty })),
      deliveryArea,
      address,
      deliverySlot,
      paymentMethod,
    })
      .then((result) => {
        if (!result.ok) {
          setErrors(result.fieldErrors ?? { form: result.message })
          return
        }
        const order = result.data
        const placed: SimulatedOrder = {
          id: order.orderNumber,
          items: order.items.map((item) => ({
            id: item.productId,
            name: item.productName,
            qty: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.lineTotal,
          })),
          estimatedTotal: order.estimatedTotal,
          deliveryFee: order.deliveryFee,
          deliveryMethod:
            order.deliveryArea === 'central'
              ? 'Central Phnom Penh cold-chain delivery'
              : 'Outer Phnom Penh and Kandal cold-chain delivery',
          address: order.address,
          deliverySlot: order.deliverySlot,
          paymentMethod: order.paymentMethod,
          timestamp: order.createdAt,
          status: order.status,
          statusHistory: order.statusHistory,
        }
        if (order.paymentMethod === 'KHQR') setPending(placed)
        else onComplete(placed)
      })
      .finally(() => setProcessing(false))
  }
  if (!currentUser)
    return (
      <main className="page-main">
        <div className="no-results checkout-signin">
          <span className="eyebrow">SECURE CHECKOUT</span>
          <h1>Sign in before placing your order</h1>
          <p>Your account keeps order history, delivery updates, and receipts together.</p>
          <button className="primary" onClick={() => go('login')}>
            Sign in to continue
          </button>
        </div>
      </main>
    )
  if (pending)
    return (
      <KhqrPayment
        orderNo={pending.id}
        onPaid={() => onComplete({ ...pending, status: 'PAID' })}
        onBack={() => setPending(null)}
      />
    )
  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <h1>Secure Checkout</h1>
          <p>Final weight and price are confirmed before capture.</p>
        </div>
      </div>
      <section className="shell dashboard-grid">
        <div className="panel">
          <h2>Delivery details</h2>
          <form className="form checkout-form" noValidate onSubmit={submit}>
            <label>
              Delivery area
              <select
                value={deliveryArea}
                onChange={(event) => {
                  setDeliveryArea(event.target.value)
                  setErrors((current) => ({ ...current, deliveryArea: '' }))
                }}
              >
                <option value="">Select your delivery area</option>
                <option value="central">Central Phnom Penh · $1.50 or free over $30</option>
                <option value="outer">Outer Phnom Penh and Kandal · $3</option>
              </select>
              {errors.deliveryArea && <span className="checkout-error">{errors.deliveryArea}</span>}
            </label>
            <label>
              Address
              <input
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value)
                  setErrors((current) => ({ ...current, address: '' }))
                }}
                placeholder="Street, Sangkat, Khan"
              />
              {errors.address && <span className="checkout-error">{errors.address}</span>}
            </label>
            <label>
              Delivery slot
              <select
                value={deliverySlot}
                onChange={(event) => {
                  setDeliverySlot(event.target.value)
                  setErrors((current) => ({ ...current, deliverySlot: '' }))
                }}
              >
                <option value="">Select delivery slot</option>
                <option>Tomorrow · 08:00–11:00</option>
                <option>Tomorrow · 14:00–17:00</option>
                <option>Day after tomorrow · 08:00–11:00</option>
                <option>Day after tomorrow · 14:00–17:00</option>
              </select>
              {errors.deliverySlot && <span className="checkout-error">{errors.deliverySlot}</span>}
            </label>
            <label>
              Payment
              <select
                value={paymentMethod}
                onChange={(event) =>
                  choosePayment(event.target.value as SimulatedOrder['paymentMethod'])
                }
              >
                <option value="">Select payment method</option>
                <option value="KHQR">ABA Pay (KHQR)</option>
              </select>
              {errors.paymentMethod && (
                <span className="checkout-error">{errors.paymentMethod}</span>
              )}
            </label>
            {errors.cart && (
              <p className="checkout-global-error" role="alert">
                {errors.cart}
              </p>
            )}
            {errors.form && (
              <p className="checkout-global-error" role="alert">
                {errors.form}
              </p>
            )}
            <button className="primary" type="submit" disabled={processing}>
              {processing ? 'Placing order…' : 'Place secure order'}
            </button>
          </form>
        </div>
        <div className="panel">
          <h2>Weight-based pricing</h2>
          <p>
            Your order is authorized at the estimated price. After weighing, Meatigo charges the
            difference or sends an automatic refund. COD orders are adjusted before delivery.
          </p>
          <div className="checkout-estimate">
            <span>Current cart estimate</span>
            <strong>{money(estimatedTotal)}</strong>
            <small>Delivery is calculated from your selected area.</small>
          </div>
          <div className="pay-logos checkout-payments">
            {(['KHQR'] as const).map((method) => (
              <button
                type="button"
                className={paymentMethod === method ? 'active' : ''}
                aria-pressed={paymentMethod === method}
                onClick={() => choosePayment(method)}
                key={method}
              >
                ABA Pay (KHQR)
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

function OrderConfirmationPage({ order }: { order?: SimulatedOrder }) {
  if (!order)
    return (
      <main className="page-main">
        <div className="no-results">
          <h1>No recent order</h1>
          <p>Complete checkout to see an order confirmation.</p>
          <button className="primary" onClick={() => go()}>
            Back to shop
          </button>
        </div>
      </main>
    )
  return (
    <main className="page-main order-confirmation">
      <div className="page-hero">
        <div className="shell">
          <span>ORDER CONFIRMED</span>
          <h1>Thank you for your order.</h1>
          <p>
            Order <b>{order.id}</b> was placed on {new Date(order.timestamp).toLocaleString()}.
          </p>
        </div>
      </div>
      <section className="shell dashboard-grid">
        <div className="panel">
          <h2>Order summary</h2>
          <div className="confirmation-items">
            {order.items.map((item) => (
              <div key={item.id}>
                <span>
                  <strong>{item.name}</strong>
                  <small>
                    {item.qty} × {money(item.unitPrice)}
                  </small>
                </span>
                <b>{money(item.lineTotal)}</b>
              </div>
            ))}
          </div>
          <div className="confirmation-total">
            <span>Estimated total</span>
            <strong>{money(order.estimatedTotal)}</strong>
          </div>
          <p className="confirmation-note">
            The final price will be adjusted after weighing. We’ll charge the difference or issue an
            automatic refund. COD orders are adjusted before delivery.
          </p>
        </div>
        <div className="panel confirmation-details">
          <h2>Delivery details</h2>
          <dl>
            <div>
              <dt>Order ID</dt>
              <dd>{order.id}</dd>
            </div>
            <div>
              <dt>Delivery method</dt>
              <dd>{order.deliveryMethod}</dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>{order.address}</dd>
            </div>
            <div>
              <dt>Delivery slot</dt>
              <dd>{order.deliverySlot}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>{paymentLabels[order.paymentMethod]}</dd>
            </div>
          </dl>
          <div className="confirmation-actions">
            <button className="primary" onClick={() => go()}>
              Back to shop
            </button>
            <button className="text-btn" onClick={() => go('orders')}>
              View my orders
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}

const orderStages = [
  ['placed', 'Placed'],
  ['confirmed', 'Supplier confirmed'],
  ['preparing', 'Preparing'],
  ['delivery-arranged', 'Delivery arranged'],
  ['out-for-delivery', 'Out for delivery'],
  ['delivered', 'Delivered'],
  ['completed', 'Completed'],
]

function StatusTimeline({ status }: { status: string }) {
  const currentIndex = Math.max(
    0,
    orderStages.findIndex(([value]) => value === status),
  )
  return (
    <div className="tracking-timeline">
      {orderStages.map(([value, label], index) => (
        <div
          key={value}
          className={
            status === 'cancelled'
              ? index === 0
                ? 'complete'
                : ''
              : index <= currentIndex
                ? 'complete'
                : ''
          }
        >
          <span>{index < currentIndex ? '✓' : index + 1}</span>
          <b>{label}</b>
        </div>
      ))}
      {status === 'cancelled' && <p className="cancelled-status">This order was cancelled.</p>}
    </div>
  )
}

function OrdersPage({
  orders,
  persistedOrders,
}: {
  orders: SimulatedOrder[]
  persistedOrders: OrderView[]
}) {
  const hasOrders = persistedOrders.length > 0 || orders.length > 0
  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <span>MY MEATIGO</span>
          <h1>My orders</h1>
          <p>Review secure account orders and earlier orders saved on this device.</p>
        </div>
      </div>
      <section className="shell collection">
        {hasOrders ? (
          <div className="order-history">
            {persistedOrders.map((order) => (
              <article className="panel persisted-order" key={order.id}>
                <div>
                  <strong>{order.orderNumber}</strong>
                  <small>{new Date(order.createdAt).toLocaleString()}</small>
                </div>
                <span>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</span>
                <b>{money(order.estimatedTotal)}</b>
                <span className="order-status">{order.status.replaceAll('-', ' ')}</span>
                <button className="secondary" onClick={() => go('tracking')}>
                  Track order
                </button>
              </article>
            ))}
            {orders.map((order) => (
              <article className="panel legacy-order" key={`legacy-${order.id}`}>
                <div>
                  <strong>{order.id}</strong>
                  <small>{new Date(order.timestamp).toLocaleString()}</small>
                </div>
                <span>{order.items.reduce((sum, item) => sum + item.qty, 0)} items</span>
                <b>{money(order.estimatedTotal)}</b>
                <small>
                  {order.deliverySlot} · {paymentLabels[order.paymentMethod]}
                </small>
                <span className="legacy-label">Saved on this device</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="no-results">
            <h2>No orders yet</h2>
            <p>Your completed checkout orders will appear here.</p>
            <button className="primary" onClick={() => go()}>
              Back to shop
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

function TrackingPage({
  orders,
  persistedOrders,
}: {
  orders: SimulatedOrder[]
  persistedOrders: OrderView[]
}) {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const normalized = submittedQuery.trim().toLowerCase()
  const persisted = persistedOrders.find((order) => order.orderNumber.toLowerCase() === normalized)
  const legacy = orders.find((order) => order.id.toLowerCase() === normalized)
  const searched = normalized.length > 0
  const status = persisted?.status ?? legacy?.status ?? 'placed'
  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <span>ORDER TRACKING</span>
          <h1>Follow your fresh order</h1>
          <p>Enter the Meatigo order number shown on your confirmation.</p>
        </div>
      </div>
      <section className="shell tracking-page">
        <form
          className="tracking-search"
          onSubmit={(event) => {
            event.preventDefault()
            setSubmittedQuery(query)
          }}
        >
          <label htmlFor="tracking-number">Order number</label>
          <div>
            <input
              id="tracking-number"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Example: MG-M5ABC-123"
            />
            <button className="primary" type="submit">
              Track order
            </button>
          </div>
        </form>
        {persisted || legacy ? (
          <article className="panel tracking-result">
            <div className="tracking-result-head">
              <div>
                <small>ORDER</small>
                <h2>{persisted?.orderNumber ?? legacy?.id}</h2>
              </div>
              <span className="order-status">{status.replaceAll('-', ' ')}</span>
            </div>
            <StatusTimeline status={status} />
            <dl>
              <div>
                <dt>Delivery window</dt>
                <dd>{persisted?.deliverySlot ?? legacy?.deliverySlot}</dd>
              </div>
              <div>
                <dt>Delivery address</dt>
                <dd>{persisted?.address ?? legacy?.address}</dd>
              </div>
            </dl>
          </article>
        ) : searched ? (
          <div className="tracking-not-found" role="status">
            <h3>We could not find that order</h3>
            <p>Check the order number or open My Orders to copy it exactly.</p>
          </div>
        ) : persistedOrders[0] ? (
          <button
            className="recent-order-prompt"
            onClick={() => {
              setQuery(persistedOrders[0].orderNumber)
              setSubmittedQuery(persistedOrders[0].orderNumber)
            }}
          >
            Track your latest order <strong>{persistedOrders[0].orderNumber}</strong>
          </button>
        ) : null}
      </section>
    </main>
  )
}

function FavoritesPage({
  favoriteIds,
  add,
  onToggleFavorite,
}: {
  favoriteIds: Set<number>
  add: (id: number) => void
  onToggleFavorite: (id: number) => void
}) {
  const favorites = products.filter((product) => favoriteIds.has(product.id))
  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <span>MY MEATIGO</span>
          <h1>Your favorites</h1>
          <p>Keep the cuts, catches, and farm products you love close at hand.</p>
        </div>
      </div>
      <section className="shell collection">
        {favorites.length ? (
          <div className="favorite-grid">
            {favorites.map((product) => (
              <div className="favorite-item" key={product.id}>
                <ProductCard product={product} add={add} />
                <button className="remove-favorite" onClick={() => onToggleFavorite(product.id)}>
                  <Icon name="heart" size={18} /> Remove from favorites
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="no-results">
            <h2>Your favorites list is empty</h2>
            <p>Tap the heart on any product to save it here.</p>
            <button className="primary" onClick={() => go()}>
              Discover products
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

function MarketplacePage({
  slug,
  tier,
  setTier,
  currentUser,
  onAuthChange,
  cart,
  add,
  estimatedTotal,
  orders,
  persistedOrders,
  favorites,
  onToggleFavorite,
  onOrderComplete,
}: {
  slug: string
  tier: string
  setTier: (t: string) => void
  currentUser: AppUserView | null
  onAuthChange: (user: AppUserView | null) => void
  cart: CartItem[]
  add: (id: number) => void
  estimatedTotal: number
  orders: SimulatedOrder[]
  persistedOrders: OrderView[]
  favorites: Set<number>
  onToggleFavorite: (id: number) => void
  onOrderComplete: (order: SimulatedOrder) => void
}) {
  if (slug === 'seller')
    return <RoleWorkspace role="seller" currentUser={currentUser} onAuthChange={onAuthChange} />
  if (slug === 'admin')
    return <RoleWorkspace role="admin" currentUser={currentUser} onAuthChange={onAuthChange} />
  if (slug === 'orders')
    return currentUser ? (
      <OrdersPage orders={orders} persistedOrders={persistedOrders} />
    ) : (
      <AuthExperience mode="Login" onAuthenticated={onAuthChange} />
    )
  if (slug === 'tracking')
    return currentUser ? (
      <TrackingPage orders={orders} persistedOrders={persistedOrders} />
    ) : (
      <AuthExperience mode="Login" onAuthenticated={onAuthChange} />
    )
  if (slug === 'favorites')
    return currentUser ? (
      <FavoritesPage favoriteIds={favorites} add={add} onToggleFavorite={onToggleFavorite} />
    ) : (
      <AuthExperience mode="Login" onAuthenticated={onAuthChange} />
    )
  if (slug === 'customer')
    return <RoleWorkspace role="customer" currentUser={currentUser} onAuthChange={onAuthChange} />
  if (slug === 'membership')
    return (
      <main className="page-main">
        <Membership tier={tier} setTier={setTier} />
      </main>
    )
  if (slug === 'farmers')
    return (
      <main className="page-main sx">
        <div className="page-hero">
          <div className="shell">
            <h1>Our Farmers &amp; Fishers</h1>
            <p>Meet the verified producers building Cambodia’s local food economy.</p>
          </div>
        </div>
        <section className="section shell">
          <div className="farmer-grid all-farmers">
            {farms.map((f) => (
              <button key={f.id} className="farmer-card" onClick={() => go(`farm/${f.id}`)}>
                <img src={f.image} alt={f.name} />
                <span>
                  <strong>{f.name}</strong>
                  <small>
                    {f.location} · {f.products}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>
    )
  if (slug.startsWith('farm/')) {
    const f = farms.find((x) => x.id === Number(slug.split('/')[1])) || farms[0]
    return (
      <main className="page-main sx">
        <div
          className="farm-profile"
          style={{ backgroundImage: `linear-gradient(90deg,#3b2a26cc,#3b2a2644),url(${f.image})` }}
        >
          <div className="shell">
            <span>
              {f.sellerType === 'Importer / Wholesaler'
                ? 'VERIFIED IMPORTER'
                : 'VERIFIED MEATIGO PRODUCER'}
            </span>
            <h1>{f.name}</h1>
            <p>
              {f.location}, Cambodia · Specializing in {f.products}
            </p>
          </div>
        </div>
        <ImporterProfileDetails farm={f} />
        <ProductRow title={`Products from ${f.name}`} filter={(p) => p.farm === f.name} add={add} />
      </main>
    )
  }
  if (slug === 'checkout')
    return (
      <CheckoutPage
        cart={cart}
        estimatedTotal={estimatedTotal}
        onComplete={onOrderComplete}
        currentUser={currentUser}
      />
    )
  if (slug === 'order-confirmation') return <OrderConfirmationPage order={orders[0]} />
  const isAdmin = slug === 'admin'
  const isSeller = slug === 'seller'
  return (
    <main className="page-main sx">
      <div className="page-hero">
        <div className="shell">
          <span>{isAdmin ? 'ADMIN' : isSeller ? 'SELLER' : 'CUSTOMER'} PORTAL</span>
          <h1>
            {isAdmin
              ? 'Marketplace overview'
              : isSeller
                ? 'Grow your farm business'
                : 'Your Meatigo account'}
          </h1>
          <p>
            {isSeller
              ? 'List products, fulfill orders and track earnings.'
              : 'Orders, delivery tracking and notifications in one place.'}
          </p>
        </div>
      </div>
      <section className="shell dashboard-grid">
        <div className="panel">
          <h2>
            {isAdmin ? 'Approvals' : isSeller ? 'Upload a product' : 'Recent order #MTG-2048'}
          </h2>
          {isSeller ? (
            <div className="form">
              <label>
                Product name
                <input placeholder="e.g. Free-Range Chicken" />
              </label>
              <label>
                Price per kg
                <input placeholder="$0.00" />
              </label>
              <label>
                Batch / expiry
                <input placeholder="Batch and expiry date" />
              </label>
              <button className="primary" onClick={() => go('seller')}>
                Submit for approval
              </button>
            </div>
          ) : (
            <>
              <div className="metric-row">
                <div>
                  <b>{isAdmin ? '12' : 'In transit'}</b>
                  <span>{isAdmin ? 'Pending farmers' : 'Cold-chain vehicle'}</span>
                </div>
                <div>
                  <b>{isAdmin ? '$18.4k' : '14:30'}</b>
                  <span>{isAdmin ? 'Total sales' : 'ETA today'}</span>
                </div>
                <div>
                  <b>{isAdmin ? '7.5%' : 'SMS on'}</b>
                  <span>{isAdmin ? 'Commission' : 'Notifications'}</span>
                </div>
              </div>
              <div className="map">
                <span>Phnom Penh live tracking</span>
                <i />
              </div>
            </>
          )}
        </div>
        <div className="panel">
          <h2>{isSeller ? 'Sales & earnings' : 'Quick actions'}</h2>
          <p>
            {isSeller
              ? 'Gross sales $2,840 · Platform commission 7.5% · Net earnings $2,627.'
              : isAdmin
                ? 'Review farmers, products and orders. Set the platform commission from 5–10%.'
                : 'Track orders, manage your membership and update delivery details.'}
          </p>
          <button
            className="secondary"
            onClick={() => go(isAdmin ? 'farmers' : isSeller ? 'category/Red Meat' : 'orders')}
          >
            Open workspace
          </button>
        </div>
      </section>
    </main>
  )
}

function Footer() {
  return (
    <footer>
      <div className="shell footer-grid">
        <div className="footer-brand">
          <span className="logo">
            <BrandLogo />
          </span>
          <p>{t('Fresh from the farm. Straight to your door. Cambodia’s traceable marketplace for local meat and seafood.')}</p>
        </div>
        <div>
          <h3>{t('Quick Links')}</h3>
          <button onClick={() => go()}>{t('Home')}</button>
          <button onClick={() => go('membership')}>{t('Membership')}</button>
          <button onClick={() => go('delivery')}>{t('Delivery Information')}</button>
          <button onClick={() => go('refund')}>{t('Refund Policy')}</button>
          <button onClick={() => go('seller')}>{t('Become a Seller')}</button>
        </div>
        <div>
          <h3>{t('Payment')}</h3>
          <p>{t('We accept ABA Pay (KHQR).')}</p>
          <div className="pay-logos">
            <b>ABA</b>
          </div>
        </div>
      </div>
      <div className="copyright shell">
        <span>© 2026 Meatigo - All Rights Reserved</span>
        <span>{t('Built for Cambodia’s local food economy.')}</span>
      </div>
    </footer>
  )
}

export default App

function FarmerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10h18" />
      <path d="M6 10c0-4 2.5-6 6-6s6 2 6 6" />
      <circle cx="12" cy="14" r="3" />
      <path d="M5 21c0-3.5 3-5 7-5s7 1.5 7 5" />
    </svg>
  )
}

function LeafIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" />
      <path d="M5 19c3-4 6-7 10-9" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

function PlanIcon({ name }: { name: string }) {
  const common = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (name === 'Gold')
    return (
      <svg {...common} aria-hidden="true">
        <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5L3 8z" />
        <path d="M5 21h14" />
      </svg>
    )
  if (name === 'Silver')
    return (
      <svg {...common} aria-hidden="true">
        <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z" />
      </svg>
    )
  return (
    <svg {...common} aria-hidden="true">
      <circle cx="12" cy="9" r="5" />
      <path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5" />
    </svg>
  )
}

import { BrandLogo } from './brand-logo'

const showcaseIds = [2, 13, 37, 4, 41]

function HeroShowcase({ add }: { add: (id: number, qty?: number) => void }) {
  const items = showcaseIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
  const count = items.length
  const [index, setIndex] = useState(0)
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [dragX, setDragX] = useState(0)
  const startX = useRef<number | null>(null)
  const moved = useRef(false)
  const showAt = (n: number) => setIndex(((n % count) + count) % count)
  if (!count) return null
  const p = items[index]
  const paused = hover || focused || dragging
  const onUp = (clientX: number) => {
    if (startX.current === null) return
    const dx = clientX - startX.current
    startX.current = null
    setDragX(0)
    setDragging(false)
    if (Math.abs(dx) > 50) showAt(index + (dx < 0 ? 1 : -1))
  }
  return (
    <div
      className={`hero-showcase ${paused ? 'sc-paused' : ''}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') showAt(index - 1)
        if (e.key === 'ArrowRight') showAt(index + 1)
      }}
      aria-roledescription="carousel"
      aria-label="Featured Meatigo products"
    >
      <div className="sc-card">
        <div
          key={p.id}
          className="sc-slide"
          style={dragX ? { transform: `translateX(${dragX * 0.35}px)` } : undefined}
          onPointerDown={(e) => {
            startX.current = e.clientX
            moved.current = false
            setDragging(true)
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (startX.current === null) return
            const dx = e.clientX - startX.current
            if (Math.abs(dx) > 6) moved.current = true
            setDragX(dx)
          }}
          onPointerUp={(e) => onUp(e.clientX)}
          onPointerCancel={() => onUp(startX.current ?? 0)}
          onClickCapture={(e) => {
            if (moved.current) {
              e.preventDefault()
              e.stopPropagation()
              moved.current = false
            }
          }}
        >
          <button className="sc-media" onClick={() => go(`product/${p.id}`)} aria-label={`View ${p.name}`}>
            <img src={productImage(p, 'main')} alt={p.name} draggable={false} />
          </button>
        </div>
      </div>
      <div className="sc-controls">
        <button className="sc-arrow sc-prev" onClick={() => showAt(index - 1)} aria-label="Previous product">
          <Icon name="arrow" size={18} />
        </button>
        <div className="sc-pills" role="tablist">
          {items.map((it, i) => (
            <button
              key={it.id}
              role="tab"
              aria-selected={i === index}
              aria-label={`Show ${it.name}`}
              className={`sc-pill ${i === index ? 'on' : ''}`}
              onClick={() => showAt(i)}
            >
              {i === index && <i className="sc-fill" onAnimationEnd={() => showAt(index + 1)} />}
            </button>
          ))}
        </div>
        <button className="sc-arrow" onClick={() => showAt(index + 1)} aria-label="Next product">
          <Icon name="arrow" size={18} />
        </button>
      </div>
    </div>
  )
}
