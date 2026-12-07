'use client'

import { useRef, useState, useTransition } from 'react'

import {
  createAccountAction,
  forgotPasswordAction,
  getAuthConfig,
  googleLoginAction,
  loginAction,
  logoutAction,
  resetPasswordAction,
  type AuthConfig,
} from './auth-actions'
import type { AppUserView } from '@/lib/auth-types'

type Role = 'customer' | 'seller' | 'admin'
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'
type Notify = (message: string) => void

const go = (path = '') => {
  window.location.hash = path
  window.scrollTo({ top: 0, behavior: 'smooth' })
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
  ['memberships', 'Memberships'],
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

const COUNTRY_CODES: [string, string][] = [
  ['Cambodia', '855'],
  ['Thailand', '66'],
  ['Vietnam', '84'],
  ['Laos', '856'],
  ['Malaysia', '60'],
  ['Singapore', '65'],
  ['China', '86'],
  ['South Korea', '82'],
  ['Japan', '81'],
  ['Australia', '61'],
  ['United Kingdom', '44'],
  ['France', '33'],
  ['Germany', '49'],
  ['US / Canada', '1'],
]

export function AuthExperience({
  mode,
  onAuthenticated,
  admin = false,
}: {
  mode: 'Login' | 'Create Account'
  onAuthenticated: (user: AppUserView) => void
  admin?: boolean
}) {
  const [seller, setSeller] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [verifyOpen, setVerifyOpen] = useState(false)
  const [config, setConfig] = useState<AuthConfig | null>(null)
  useEffectLive(() => {
    let live = true
    void getAuthConfig().then((c) => live && setConfig(c))
    return () => {
      live = false
    }
  }, [])
  const [showPassword, setShowPassword] = useState(false)
  const [info, setInfo] = useState('')
  const [savedEmail] = useState(() => {
    try {
      return localStorage.getItem('meatigo-email') ?? ''
    } catch {
      return ''
    }
  })
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const needsVerify = mode === 'Create Account' && !!config?.requirePhoneVerification && !!config?.telegramBot
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError('')
    setInfo('')
    if (needsVerify && !verifyOpen) {
      // Step 2: show the code box and open Telegram (inside the tap, so it is not blocked).
      setVerifyOpen(true)
      window.open(`https://t.me/${config?.telegramBot}?start=register`, '_blank', 'noopener')
      return
    }
    if (mode === 'Login') {
      try {
        if (formData.get('remember')) localStorage.setItem('meatigo-email', String(formData.get('email') ?? ''))
        else localStorage.removeItem('meatigo-email')
      } catch {
        /* storage may be unavailable */
      }
    }
    startTransition(async () => {
      const result =
        mode === 'Login' ? await loginAction(formData, admin ? 'admin' : undefined) : await createAccountAction(formData)
      if (!result.ok) {
        setError(result.message)
        return
      }
      onAuthenticated(result.user)
      go(result.user.accountType)
    })
  }
  return (
    <main className="lg-page">
      <section className="lg-aside">
        <button type="button" className="lg-logo" onClick={() => go()} aria-label="Meatigo home">
          <BrandLogo />
        </button>
        <div className="lg-aside-copy">
          <h1>{admin ? 'Admin Portal' : mode === 'Login' ? t('Welcome Back') : 'Join Meatigo'}</h1>
          <p>
            {admin
              ? 'Authorised Meatigo administrators only.'
              : mode === 'Login'
              ? 'Sign in with your credentials to access your account.'
              : 'Create an account to shop fresh local meat and seafood, or to sell as a farm.'}
          </p>
        </div>
      </section>
      <section className="lg-card">
        <button type="button" className="lg-back" onClick={() => go()}>
          ← {t('Back to shop')}
        </button>
        <div className="lg-form-wrap">
          {forgot ? (
            <ForgotFlow defaultEmail={savedEmail} telegramBot={config?.telegramBot ?? null} onBack={() => setForgot(false)} />
          ) : (
          <>
          <h2 className="lg-title">{admin ? 'Administrator Sign In' : mode === 'Login' ? t('Login to Your Account') : t('Create Your Account')}</h2>
          <p className="lg-greet">{admin ? 'Sign in to manage Meatigo.' : `${greeting()}!`}</p>
          <form onSubmit={submit}>
            {mode === 'Create Account' && (
              <label className="lg-field">
                <span>{t('Full name')}</span>
                <input name="fullName" required minLength={2} autoComplete="name" placeholder="Your full name" />
              </label>
            )}
            {mode === 'Create Account' && (
              <label className="lg-field">
                <span>{t('Phone number')}</span>
                <div className="lg-phone">
                  <select name="dial" defaultValue="855" aria-label="Country code">
                    {COUNTRY_CODES.map(([name, dial]) => (
                      <option key={name} value={dial}>
                        {name} +{dial}
                      </option>
                    ))}
                  </select>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    autoComplete="tel-national"
                    placeholder="012 345 678"
                    onInput={(event) => {
                      event.currentTarget.value = event.currentTarget.value.replace(/[^\d ]/g, '')
                    }}
                  />
                </div>
              </label>
            )}
            {needsVerify && verifyOpen && (
              <div className="lg-verify">
                {(
                  <label className="lg-field">
                    <span>Enter the 6-digit code</span>
                    <input
                      name="phoneCode"
                      required
                      autoFocus
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      autoComplete="one-time-code"
                      placeholder="123456"
                    />
                    <small className="lg-hint">
                      In Telegram, tap Start and share your phone number. The bot sends your code.{' '}
                      <a href={`https://t.me/${config.telegramBot}?start=register`} target="_blank" rel="noreferrer">
                        Open Telegram again
                      </a>
                    </small>
                  </label>
                )}
              </div>
            )}
            <label className="lg-field">
              <span>
                {admin ? 'Email Address' : mode === 'Login' ? t('Phone number or email') : 'Email (optional)'}
              </span>
              <input
                name="email"
                type={admin || mode === 'Create Account' ? 'email' : 'text'}
                required={mode === 'Login'}
                autoComplete={mode === 'Login' && !admin ? 'username' : 'email'}
                defaultValue={mode === 'Login' ? savedEmail : ''}
                placeholder={admin ? 'you@example.com' : mode === 'Login' ? '012 345 678 or you@example.com' : 'you@example.com'}
              />
            </label>
            <label className="lg-field">
              <span>{t('Password')}</span>
              <div className="lg-pass">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete={mode === 'Login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'Login' ? 'Enter your password' : 'At least 8 characters'}
                />
                <button
                  type="button"
                  className="lg-eye"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <EyeIcon off={!showPassword} />
                </button>
              </div>
            </label>
            {admin ? null : mode === 'Login' ? (
              <div className="lg-row">
                <label className="lg-check">
                  <input name="remember" type="checkbox" defaultChecked={Boolean(savedEmail)} />
                  <span>{t('Remember me')}</span>
                </label>
                <button
                  type="button"
                  className="lg-forgot"
                  onClick={() => setForgot(true)}
                >
                  {t('Forgot Password?')}
                </button>
              </div>
            ) : (
              <label className="lg-check lg-seller">
                <input
                  name="seller"
                  type="checkbox"
                  checked={seller}
                  onChange={(event) => setSeller(event.target.checked)}
                />
                <span>
                  <b>Register as a farm or supplier</b>
                  <small>Your application stays pending until an administrator approves it.</small>
                </span>
              </label>
            )}
            {info && (
              <p className="lg-info" role="status">
                {info}
              </p>
            )}
            {error && (
              <p className="lg-error" role="alert">
                {error}
              </p>
            )}
            <button className="lg-submit" type="submit" disabled={isPending}>
              {isPending
                ? mode === 'Login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'Login'
                  ? t('Login')
                  : needsVerify && !verifyOpen
                    ? 'Continue'
                    : seller
                      ? 'Create account and apply'
                      : 'Create account'}
            </button>
          </form>
          {!admin && config?.googleClientId && (
            <GoogleSignIn
              clientId={config.googleClientId}
              onDone={(user) => {
                onAuthenticated(user)
                go(user.accountType)
              }}
              onError={setError}
            />
          )}
          {!admin && (
          <p className="lg-switch">
            {mode === 'Login' ? t("Don't have an account?") : t('Already have an account?')}{' '}
            <button type="button" onClick={() => go(mode === 'Login' ? 'register' : 'login')}>
              {mode === 'Login' ? t('Register') : t('Login')}
            </button>
          </p>
          )}
          </>
          )}
        </div>
      </section>
    </main>
  )
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: { client_id: string; callback: (r: { credential: string }) => void }) => void
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void
        }
      }
    }
  }
}

function GoogleSignIn({
  clientId,
  onDone,
  onError,
}: {
  clientId: string
  onDone: (user: AppUserView) => void
  onError: (message: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffectLive(() => {
    const render = () => {
      if (!window.google || !box.current) return
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          const result = await googleLoginAction(response.credential)
          if (result.ok) onDone(result.user)
          else onError(result.message)
        },
      })
      box.current.innerHTML = ''
      window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', width: 340, text: 'continue_with' })
    }
    if (window.google) {
      render()
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = render
    document.head.appendChild(script)
  }, [clientId])
  return (
    <div style={{ margin: '18px 0 4px', display: 'grid', justifyItems: 'center', gap: 10 }}>
      <small style={{ color: '#7b6a6c' }}>or</small>
      <div ref={box} />
    </div>
  )
}

function ForgotFlow({
  defaultEmail,
  telegramBot,
  onBack,
}: {
  defaultEmail: string
  telegramBot: string | null
  onBack: () => void
}) {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email')
  const [email, setEmail] = useState(defaultEmail)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const [showPassword, setShowPassword] = useState(false)
  const sendCode = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await forgotPasswordAction(email)
      if (!result.ok) return setError(result.message)
      setStep('code')
    })
  }
  const reset = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    startTransition(async () => {
      const result = await resetPasswordAction(
        email,
        String(form.get('code') ?? ''),
        String(form.get('password') ?? ''),
      )
      if (!result.ok) return setError(result.message)
      setStep('done')
    })
  }
  if (step === 'done')
    return (
      <>
        <h2 className="lg-title">Password updated</h2>
        <p className="lg-greet">You can now sign in with your new password.</p>
        <button className="lg-submit" type="button" onClick={onBack}>
          Back to login
        </button>
      </>
    )
  return (
    <>
      <h2 className="lg-title">Reset your password</h2>
      <p className="lg-greet">
        {step === 'email'
          ? 'Enter your phone number or email and we will send you a 6-digit code.'
          : 'We sent a 6-digit code to your Telegram or email. It works for 15 minutes.'}
      </p>
      {telegramBot ? (
        <p className="lg-info">
          No code in Telegram? First time only:{' '}
          <a href={`https://t.me/${telegramBot}?start=reset`} target="_blank" rel="noreferrer">
            <b>Open Telegram</b>
          </a>
          , tap Start and share your phone number. Meatigo links your Telegram, sends this code, and from then on every code
          arrives by itself.
        </p>
      ) : (
        <p className="lg-info">
          Registered with only a phone number? Call or message Meatigo and an administrator will give you a new password.
        </p>
      )}
      {step === 'email' ? (
        <form key="email-step" onSubmit={sendCode}>
          <label className="lg-field">
            <span>Phone number or email</span>
            <input
              type="text"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
          {error && (
            <p className="lg-error" role="alert">
              {error}
            </p>
          )}
          <button className="lg-submit" type="submit" disabled={pending}>
            {pending ? 'Sending…' : 'Send code'}
          </button>
        </form>
      ) : (
        <form key="code-step" onSubmit={reset}>
          <label className="lg-field">
            <span>6-digit code</span>
            <input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" placeholder="123456" />
          </label>
          <label className="lg-field">
            <span>New password</span>
            <div className="lg-pass">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                className="lg-eye"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
              >
                <EyeIcon off={!showPassword} />
              </button>
            </div>
          </label>
          {error && (
            <p className="lg-error" role="alert">
              {error}
            </p>
          )}
          <button className="lg-submit" type="submit" disabled={pending}>
            {pending ? 'Saving…' : 'Set new password'}
          </button>
          <p className="lg-switch">
            <button type="button" onClick={() => setStep('email')}>
              Send a new code
            </button>
          </p>
        </form>
      )}
      <p className="lg-switch">
        <button type="button" onClick={onBack}>
          ← Back to login
        </button>
      </p>
    </>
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
  const [feedback, setFeedback] = useState('')
  const notify: Notify = (message) => {
    setFeedback(message)
    window.setTimeout(() => setFeedback(''), 3200)
  }
  if (!currentUser)
    return <AuthExperience mode="Login" admin={role === 'admin'} onAuthenticated={(user) => onAuthChange?.(user)} />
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
          <span>
            {currentUser
              ? currentUser.fullName.slice(0, 1).toUpperCase()
              : role === 'seller'
                ? 'FS'
                : role === 'admin'
                  ? 'AD'
                  : 'CU'}
          </span>
          <div>
            <strong>
              {currentUser?.fullName ||
                (role === 'seller'
                  ? 'Farm workspace'
                  : role === 'admin'
                    ? 'Admin workspace'
                    : 'My Meatigo')}
            </strong>
            <small>{currentUser?.email || 'Interface preview'}</small>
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
            <button
              className="ws-help"
              onClick={() => notify('Meatigo support is ready at hello@meatigo.kh.')}
            >
              Help
            </button>
            <span className="ws-avatar">
              {currentUser
                ? currentUser.fullName.slice(0, 1).toUpperCase()
                : role.slice(0, 1).toUpperCase()}
            </span>
          </div>
        </header>
        {role === 'seller' && currentUser.sellerStatus !== 'approved' && (
          <Notice title="Seller application pending" tone="warning">
            Product publishing and order fulfilment unlock after a Meatigo administrator approves
            your supplier account.
          </Notice>
        )}
        {role === 'seller' ? (
          <SellerPanel active={active} setActive={setActive} notify={notify} />
        ) : role === 'admin' ? (
          <AdminPanel active={active} notify={notify} />
        ) : (
          <CustomerPanel active={active} notify={notify} />
        )}
      </section>
      {feedback && (
        <div className="action-toast" role="status" aria-live="polite">
          {feedback}
        </div>
      )}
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

function SellerPanelOld({
  active,
  setActive,
  notify,
}: {
  active: string
  setActive: (value: string) => void
  notify: Notify
}) {
  if (active === 'overview')
    return (
      <>
        <div className="ws-page-actions">
          <div>
            <h2>Good morning</h2>
            <p>Here is what needs your attention.</p>
          </div>
          <button className="primary" onClick={() => setActive('editor')}>
            Add product
          </button>
        </div>
        <div className="ws-stats">
          <Stat label="APPLICATION" value="Pending" help="Waiting for admin review" />
          <Stat label="ACTIVE PRODUCTS" value="—" help="Available after approval" />
          <Stat label="OPEN ORDERS" value="—" help="No connected order data" />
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
            <div className="current">
              <b>2</b>
              <span>
                <strong>Application review</strong>
                <small>An administrator reviews your details</small>
              </span>
            </div>
            <div>
              <b>3</b>
              <span>
                <strong>Add products</strong>
                <small>Enter price, stock, origin, and photos</small>
              </span>
            </div>
            <div>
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
          <button className="primary" onClick={() => setActive('editor')}>
            Add product
          </button>
        </div>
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
              <tr>
                <td>
                  <b>Salmon Skin On</b>
                  <small>Frozen · per kg</small>
                </td>
                <td>$20.50</td>
                <td>
                  <input className="ws-stock" type="number" min="0" step="1" defaultValue="0" />
                </td>
                <td>
                  <Badge tone="warning">Draft</Badge>
                </td>
                <td>
                  <button className="ws-link" onClick={() => setActive('editor')}>
                    Edit
                  </button>
                  <button
                    className="ws-link ws-danger-text"
                    onClick={() => notify('Salmon Skin On has been deactivated.')}
                  >
                    Deactivate
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <b>Salmon Skinless</b>
                  <small>Frozen · per kg</small>
                </td>
                <td>$22.00</td>
                <td>
                  <input className="ws-stock" type="number" min="0" step="1" defaultValue="0" />
                </td>
                <td>
                  <Badge>Inactive</Badge>
                </td>
                <td>
                  <button className="ws-link" onClick={() => setActive('editor')}>
                    Edit
                  </button>
                  <button
                    className="ws-link ws-danger-text"
                    onClick={() => notify('Salmon Skinless was removed from this draft list.')}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    )
  if (active === 'editor') return <ProductEditor notify={notify} />
  if (active === 'orders')
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>Incoming orders</h2>
            <p>Accept only orders you can fulfil.</p>
          </div>
          <select>
            <option>All statuses</option>
            <option>Needs response</option>
            <option>Preparing</option>
            <option>Completed</option>
          </select>
        </div>
        <EmptyState
          title="No incoming orders"
          text="Orders containing your approved products will appear here."
        />
      </section>
    )
  if (active === 'sales')
    return (
      <>
        <div className="ws-stats">
          <Stat label="COMPLETED ORDERS" value="—" help="No order data connected" />
          <Stat label="PRODUCT SALES" value="—" help="Shown after fulfilment" />
          <Stat label="PERIOD" value="This month" help="Filter when data is available" />
        </div>
        <section className="ws-panel">
          <EmptyState
            title="No sales history"
            text="Completed orders and product totals will appear here."
          />
        </section>
      </>
    )
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Farm or supplier profile</h2>
          <p>Keep contact and business details accurate.</p>
        </div>
        <Badge tone="warning">Pending review</Badge>
      </div>
      <form
        className="ws-form"
        onSubmit={(event) => {
          event.preventDefault()
          notify('Supplier profile changes saved.')
        }}
      >
        <div>
          <label>
            Business name
            <input placeholder="Business or farm name" />
          </label>
          <label>
            Contact person
            <input placeholder="Full name" />
          </label>
        </div>
        <div>
          <label>
            Phone number
            <input placeholder="+855 ..." />
          </label>
          <label>
            Province
            <select>
              <option>Phnom Penh</option>
              <option>Kandal</option>
              <option>Other</option>
            </select>
          </label>
        </div>
        <label>
          Business description
          <textarea rows={4} placeholder="What do you supply?" />
        </label>
        <button className="primary" type="submit">
          Save changes
        </button>
      </form>
    </section>
  )
}

function ProductEditor({ notify }: { notify: Notify }) {
  const [available, setAvailable] = useState(true)
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Add product</h2>
          <p>Use verified information customers can understand.</p>
        </div>
        <Badge>Draft</Badge>
      </div>
      <form
        className="ws-form"
        onSubmit={(event) => {
          event.preventDefault()
          notify('Product submitted for Meatigo approval.')
        }}
      >
        <div>
          <label>
            Product name
            <input required placeholder="Example: Salmon Skin On" />
          </label>
          <label>
            Category
            <select>
              <option>Salmon</option>
              <option>Seafood</option>
              <option>Poultry</option>
              <option>Red meat</option>
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea
            required
            rows={4}
            placeholder="Describe the cut, condition, size, and suitable uses."
          />
        </label>
        <div>
          <label>
            Price
            <input required type="number" min="0" step="0.01" placeholder="0.00" />
          </label>
          <label>
            Unit
            <select>
              <option>Per kg</option>
              <option>Per pack</option>
              <option>Per item</option>
            </select>
          </label>
        </div>
        <div>
          <label>
            Stock quantity
            <input required type="number" min="0" step="1" placeholder="0" />
          </label>
          <label>
            Country of origin
            <input required placeholder="Country" />
          </label>
        </div>
        <div>
          <label>
            Batch number
            <input placeholder="Enter verified batch" />
          </label>
          <label>
            Product photos
            <input type="file" accept="image/*" multiple />
          </label>
        </div>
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
        <Notice title="Before submitting">
          Confirm the price, stock, origin, and batch information. An administrator must approve a
          new product.
        </Notice>
        <div className="ws-form-actions">
          <button
            className="secondary"
            type="button"
            onClick={() => notify('Product draft saved on this device.')}
          >
            Save draft
          </button>
          <button className="primary" type="submit">
            Submit for approval
          </button>
        </div>
      </form>
    </section>
  )
}

function AdminPanel({ active, notify }: { active: string; notify: Notify }) {
  if (active === 'overview') return <AdminOverviewLive />
  if (active === 'memberships') return <AdminMembersLive />
  if (active === 'orders') return <AdminOrdersLive notify={notify} />
  if (active === 'sellers') return <AdminSellersLive notify={notify} />
  if (active === 'products') return <AdminProductsLive notify={notify} />
  if (active === 'overview')
    return (
      <>
        <div className="ws-stats">
          <Stat label="CUSTOMERS" value="—" help="Connect accounts to view" />
          <Stat label="SELLERS" value="—" help="Connect applications to view" />
          <Stat label="ORDERS" value="—" help="Connect orders to view" />
          <Stat label="PRODUCTS" value="—" help="Connect catalog to view" />
        </div>
        <div className="ws-grid">
          <section className="ws-panel">
            <h2>Review queues</h2>
            <ul className="ws-queue">
              <li>
                <span>Seller applications</span>
                <Badge>Empty</Badge>
              </li>
              <li>
                <span>Product submissions</span>
                <Badge>Empty</Badge>
              </li>
              <li>
                <span>Complaints and refunds</span>
                <Badge>Empty</Badge>
              </li>
            </ul>
          </section>
          <section className="ws-panel">
            <h2>System readiness</h2>
            <Notice title="Authentication required" tone="warning">
              Connect protected admin access before launch.
            </Notice>
            <Notice title="Database required" tone="warning">
              Counts and review queues need persistent records.
            </Notice>
          </section>
        </div>
      </>
    )
  if (active === 'sellers')
    return (
      <ReviewQueue
        title="Seller applications"
        text="Review pending applications, then approve or reject with a reason."
        empty="No seller applications"
        actions={['Approve', 'Reject', 'Suspend', 'Reinstate']}
      />
    )
  if (active === 'products')
    return (
      <ReviewQueue
        title="Product submissions"
        text="Check photos, origin, price, stock, and batch details."
        empty="No products awaiting review"
        actions={['Approve', 'Request changes', 'Reject']}
      />
    )
  if (active === 'orders')
    return (
      <section className="ws-panel">
        <div className="ws-panel-head">
          <div>
            <h2>All orders</h2>
            <p>Monitor responsibility and progress through every stage.</p>
          </div>
          <select>
            <option>All statuses</option>
            <option>Pending</option>
            <option>Paid</option>
            <option>Shipped</option>
            <option>Delivered</option>
            <option>Cancelled</option>
          </select>
        </div>
        <OrderFlow />
        <EmptyState
          title="No orders recorded"
          text="Orders will appear here when persistent checkout is connected."
        />
      </section>
    )
  if (active === 'accounts') return <AdminAccountsLive />
  if (active === 'support')
    return (
      <ReviewQueue
        title="Complaints and refunds"
        text="Review evidence, contact the customer, and record a resolution."
        empty="No open support requests"
        actions={['Review', 'Resolve', 'Reject refund']}
      />
    )
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Delivery areas and fees</h2>
          <p>Publish only confirmed service areas and fees.</p>
        </div>
        <button
          className="primary"
          onClick={() => notify('Complete the delivery area form below.')}
        >
          Add area
        </button>
      </div>
      <form
        className="ws-form ws-delivery"
        onSubmit={(event) => {
          event.preventDefault()
          notify('Delivery area saved.')
          event.currentTarget.reset()
        }}
      >
        <label>
          Area name
          <input placeholder="Example: Central Phnom Penh" />
        </label>
        <label>
          Covered districts
          <input placeholder="Enter districts" />
        </label>
        <label>
          Delivery fee
          <input type="number" min="0" step="0.01" placeholder="0.00" />
        </label>
        <button className="primary" type="submit">
          Save area
        </button>
      </form>
      <EmptyState
        title="No delivery areas configured"
        text="Add a service area before making delivery promises."
      />
    </section>
  )
}

function ReviewQueue({
  title,
  text,
  empty,
  actions,
}: {
  title: string
  text: string
  empty: string
  actions: string[]
}) {
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <select>
          <option>All statuses</option>
          <option>Pending</option>
          <option>Approved</option>
          <option>Rejected</option>
        </select>
      </div>
      <div className="ws-action-key">
        <span>Available review actions:</span>
        {actions.map((action) => (
          <Badge key={action}>{action}</Badge>
        ))}
      </div>
      <EmptyState
        title={empty}
        text="New records will appear here with timestamps and decision history."
      />
    </section>
  )
}

function CustomerPanel({ active, notify }: { active: string; notify: Notify }) {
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
          <button
            className="primary"
            onClick={() => notify('Address editor opened. Enter your delivery details in Account.')}
          >
            Add address
          </button>
        </div>
        <EmptyState title="No saved addresses" text="Your delivery addresses will appear here." />
      </section>
    )
  return (
    <div className="ws-grid">
      <section className="ws-panel">
        <h2>Account details</h2>
        <form
          className="ws-form"
          onSubmit={(event) => {
            event.preventDefault()
            notify('Profile saved.')
          }}
        >
          <label>
            Full name
            <input placeholder="Your full name" />
          </label>
          <label>
            Email address
            <input type="email" placeholder="name@example.com" />
          </label>
          <label>
            Phone number
            <input placeholder="+855 ..." />
          </label>
          <button className="primary" type="submit">
            Save profile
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

import { useEffect as useEffectLive } from 'react'
import {
  getAdminStatsAction,
  listAdminOrdersAction,
  manageMembershipAction,
  updateOrderStatusAction,
  type AdminOrder,
  type AdminStats,
} from './admin-actions'

const LIVE_STATUS_OPTIONS = [
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]

function AdminOverviewLive() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [error, setError] = useState('')
  useEffectLive(() => {
    void getAdminStatsAction().then((r) => {
      if (r.ok) setStats(r.data)
      else setError(r.message)
    })
  }, [])
  const num = (n?: number) => (stats ? String(n ?? 0) : '…')
  const usd = (n?: number) => (stats ? '$' + (n ?? 0).toFixed(2) : '…')
  return (
    <>
      {error && (
        <Notice title="Could not load the dashboard" tone="warning">
          {error}
        </Notice>
      )}
      <div className="ws-stats">
        <Stat label="CUSTOMERS" value={num(stats?.customers)} help="Registered accounts" />
        <Stat label="ORDERS" value={num(stats?.orders)} help="All shop orders" />
        <Stat label="PRODUCTS" value={num(stats?.products)} help="Active in the catalog" />
        <Stat label="MEMBERS" value={num(stats?.members)} help="Active memberships" />
      </div>
      <div className="ws-stats">
        <Stat label="SALES REVENUE" value={usd(stats?.salesRevenue)} help="Paid shop orders" />
        <Stat label="MEMBERSHIP REVENUE" value={usd(stats?.membershipRevenue)} help="Paid plans" />
        <Stat label="OPEN ORDERS" value={num(stats?.openOrders)} help="Paid, not yet delivered" />
        <Stat label="NEEDS CHECKING" value={num(stats?.paymentsToCheck)} help="Payments waiting for you" />
      </div>
    </>
  )
}

function AdminOrdersLive({ notify }: { notify: Notify }) {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null)
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  useEffectLive(() => {
    let live = true
    void listAdminOrdersAction(filter).then((r) => {
      if (!live) return
      if (r.ok) {
        setOrders(r.data)
        setError('')
      } else setError(r.message)
    })
    return () => {
      live = false
    }
  }, [filter, reload])
  const label = (s: string) => s.replace(/_/g, ' ')
  const change = async (orderNo: string, status: string) => {
    const r = await updateOrderStatusAction(orderNo, status)
    if (r.ok) {
      notify(orderNo + ' is now ' + label(status))
      setReload((n) => n + 1)
    } else notify(r.message)
  }
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>All orders</h2>
          <p>Update each order as it moves to your customer.</p>
        </div>
        <select value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">All statuses</option>
          <option value="PENDING_PAYMENT">PENDING PAYMENT</option>
          <option value="PAID">PAID</option>
          {LIVE_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </div>
      {error && <p role="alert">{error}</p>}
      {orders && orders.length === 0 && (
        <EmptyState title="No orders yet" text="Orders appear here as customers check out." />
      )}
      {orders && orders.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
            <thead>
              <tr>
                <th style={cell}>Order</th>
                <th style={cell}>Customer</th>
                <th style={cell}>Area</th>
                <th style={cell}>Total</th>
                <th style={cell}>Status</th>
                <th style={cell}>Placed</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.orderNo}>
                  <td style={cell}>{o.orderNo}</td>
                  <td style={cell}>
                    {o.customerName}
                    <br />
                    <small>{o.customerEmail}</small>
                  </td>
                  <td style={cell}>{o.area}</td>
                  <td style={cell}>
                    ${o.total.toFixed(2)}
                    {o.discount > 0 && <small> (member discount ${o.discount.toFixed(2)})</small>}
                  </td>
                  <td style={cell}>
                    {['PENDING_PAYMENT', 'DELIVERED', 'CANCELLED'].includes(o.status) ? (
                      label(o.status)
                    ) : (
                      <select
                        value={o.status}
                        onChange={(event) => void change(o.orderNo, event.target.value)}
                      >
                        {o.status === 'PAID' && <option value="PAID">PAID</option>}
                        {LIVE_STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {label(s)}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td style={cell}>{new Date(o.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

import {
  createSellerProductAction,
  listCategoriesAction,
  listSellerProductsAction,
  updateStockAction,
  type CategoryOption,
  type SellerData,
} from './seller-actions'

function SellerPanel({ active = 'overview', notify }: { active?: string; notify: Notify }) {
  const [data, setData] = useState<SellerData | null>(null)
  const [cats, setCats] = useState<CategoryOption[]>([])
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  useEffectLive(() => {
    let live = true
    void listSellerProductsAction().then((r) => {
      if (!live) return
      if (r.ok) {
        setData(r.data)
        setError('')
      } else setError(r.message)
    })
    return () => {
      live = false
    }
  }, [reload])
  useEffectLive(() => {
    void listCategoriesAction().then((r) => {
      if (r.ok) setCats(r.data)
    })
  }, [])
  const add = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    setBusy(true)
    const file = f.get('photo')
    let photoData = ''
    if (file instanceof File && file.size > 0) {
      try {
        photoData = await shrinkImage(file)
      } catch {
        setBusy(false)
        notify('Could not read that photo. Try a JPG or PNG.')
        return
      }
    }
    const r = await createSellerProductAction({
      name: String(f.get('name') ?? '').trim(),
      price: Number(f.get('price')),
      stock: Number(f.get('stock')),
      sizeLabel: String(f.get('sizeLabel') ?? '').trim() || undefined,
      categoryId: String(f.get('categoryId') ?? ''),
      imageUrl: photoData || String(f.get('imageUrl') ?? '').trim() || undefined,
    })
    setBusy(false)
    if (r.ok) {
      notify('Product published. It is now live in the shop.')
      setPreview('')
      form.reset()
      setReload((n) => n + 1)
    } else notify(r.message)
  }
  const saveStock = async (id: number, value: string) => {
    const r = await updateStockAction(id, Number(value))
    notify(r.ok ? 'Stock updated.' : r.message)
  }
  const editPrice = async (id: number, current: number) => {
    const v = window.prompt('New price in USD', String(current))
    if (v === null) return
    const price = Number(v)
    if (!(price > 0)) {
      notify('Enter a price above 0.')
      return
    }
    const r = await updateSellerProductAction(id, { price })
    notify(r.ok ? 'Price updated.' : r.message)
    if (r.ok) setReload((n) => n + 1)
  }
  const toggleLive = async (id: number, live: boolean) => {
    const r = await updateSellerProductAction(id, { live })
    notify(r.ok ? (live ? 'Product is live.' : 'Product hidden from customers.') : r.message)
    if (r.ok) setReload((n) => n + 1)
  }
  const approved = data?.farmStatus === 'APPROVED'
  if (active === 'orders' || active === 'sales') return <SellerOrdersLive mode={active} />
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  return (
    <>
      {error && (
        <Notice title="Could not load your farm" tone="warning">
          {error}
        </Notice>
      )}
      {data && !approved && (
        <Notice title="Waiting for approval" tone="warning">
          {data.farmName} is {String(data.farmStatus).toLowerCase()}. You can add products once an
          administrator approves your farm.
        </Notice>
      )}
      <div className="ws-stats" style={active === 'overview' ? undefined : { display: 'none' }}>
        <Stat label="PRODUCTS" value={String(data?.products.length ?? 0)} help="Added by your farm" />
        <Stat label="IN THE SHOP" value={String(data?.products.filter((p) => p.live).length ?? 0)} help="Visible to customers" />
        <Stat label="HIDDEN" value={String(data?.products.filter((p) => !p.live).length ?? 0)} help="Hidden from customers" />
        <Stat label="FARM STATUS" value={data?.farmStatus ? data.farmStatus.charAt(0) + data.farmStatus.slice(1).toLowerCase() : '…'} help="Set by an administrator" />
      </div>
      <section className="ws-panel" style={active === 'editor' ? undefined : { display: 'none' }}>
        <div className="ws-panel-head">
          <div>
            <h2>{data?.farmName ?? 'My farm'}</h2>
            <p>New products go live in the shop as soon as you publish them.</p>
          </div>
        </div>
        {approved && (
          <form
            className="ws-form"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, alignItems: 'end' }}
            onSubmit={(event) => void add(event)}
          >
            <label>
              Product name
              <input name="name" required minLength={2} placeholder="Example: Kampot Pork Belly" />
            </label>
            <label>
              Price (USD)
              <input name="price" type="number" min="0.01" step="0.01" required />
            </label>
            <label>
              Stock
              <input name="stock" type="number" min="0" step="1" required />
            </label>
            <label>
              Pack size
              <input name="sizeLabel" placeholder="About 1 kg" />
            </label>
            <label>
              Category
              <select name="categoryId" required defaultValue="">
                <option value="">Choose a category</option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Photo
              <input
                name="photo"
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const picked = event.target.files?.[0]
                  setPreview(picked ? URL.createObjectURL(picked) : '')
                }}
              />
            </label>
            {preview && (
              <img src={preview} alt="Preview" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 12 }} />
            )}
            <label>
              Or photo link (optional)
              <input name="imageUrl" type="url" placeholder="https://..." />
            </label>
            <button className="primary" type="submit" disabled={busy} style={{ gridColumn: '1 / -1' }}>
              {busy ? 'Publishing…' : 'Publish product'}
            </button>
          </form>
        )}
      </section>
      {active === 'profile' && (
        <section className="ws-panel">
          <h2>Farm profile</h2>
          <p>
            Farm name: <strong>{data?.farmName ?? '…'}</strong>
          </p>
          <p>
            Status:{' '}
            <Badge>{data?.farmStatus ? data.farmStatus.charAt(0) + data.farmStatus.slice(1).toLowerCase() : '…'}</Badge>
          </p>
          <p>Only an administrator can change a farm's approval status.</p>
        </section>
      )}
      <section
        className="ws-panel"
        style={active === 'products' || active === 'overview' ? undefined : { display: 'none' }}
      >
        <h2>My products</h2>
        {data && data.products.length === 0 && (
          <EmptyState title="No products yet" text="Add your first product once your farm is approved." />
        )}
        {data && data.products.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
              <thead>
                <tr>
                  <th style={cell}>Product</th>
                  <th style={cell}>Category</th>
                  <th style={cell}>Price</th>
                  <th style={cell}>Stock</th>
                  <th style={cell}>Status</th>
                  <th style={cell}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td style={cell}>{p.name}</td>
                    <td style={cell}>{p.category}</td>
                    <td style={cell}>${p.price.toFixed(2)}</td>
                    <td style={cell}>
                      <input
                        type="number"
                        min="0"
                        defaultValue={p.stock}
                        style={{ width: 80 }}
                        onBlur={(event) => void saveStock(p.id, event.target.value)}
                      />
                    </td>
                    <td style={cell}><Badge>{p.live ? 'Live' : 'Hidden'}</Badge></td>
                    <td style={cell}>
                      <button type="button" onClick={() => void editPrice(p.id, p.price)}>
                        Edit price
                      </button>{' '}
                      <button type="button" onClick={() => void toggleLive(p.id, !p.live)}>
                        {p.live ? 'Hide' : 'Show'}
                      </button>
                    </td>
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

import {
  listAdminSellersAction,
  listPendingProductsAction,
  reviewProductAction,
  setSellerStatusAction,
  type AdminSeller,
  type PendingProduct,
} from './admin-actions'

function AdminSellersLive({ notify }: { notify: Notify }) {
  const [rows, setRows] = useState<AdminSeller[] | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  useEffectLive(() => {
    let live = true
    void listAdminSellersAction().then((r) => {
      if (!live) return
      if (r.ok) {
        setRows(r.data)
        setError('')
      } else setError(r.message)
    })
    return () => {
      live = false
    }
  }, [reload])
  const set = async (id: string, status: string) => {
    const r = await setSellerStatusAction(id, status)
    notify(r.ok ? 'Seller is now ' + status.toLowerCase() : r.message)
    if (r.ok) setReload((n) => n + 1)
  }
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Seller applications</h2>
          <p>Approve farms before they can add products.</p>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {rows && rows.length === 0 && (
        <EmptyState title="No seller applications" text="Farm sign-ups appear here." />
      )}
      {rows && rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
            <thead>
              <tr>
                <th style={cell}>Farm</th>
                <th style={cell}>Owner</th>
                <th style={cell}>Products</th>
                <th style={cell}>Status</th>
                <th style={cell}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.id}>
                  <td style={cell}>{f.name}</td>
                  <td style={cell}>
                    {f.ownerName}
                    <br />
                    <small>{f.ownerEmail}</small>
                  </td>
                  <td style={cell}>{f.products}</td>
                  <td style={cell}>{f.status}</td>
                  <td style={cell}>
                    <button className="primary" onClick={() => void set(f.id, 'APPROVED')}>
                      Approve
                    </button>{' '}
                    <button onClick={() => void set(f.id, 'REJECTED')}>Reject</button>{' '}
                    <button onClick={() => void set(f.id, 'SUSPENDED')}>Suspend</button>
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

function AdminProductsLive({ notify }: { notify: Notify }) {
  const [rows, setRows] = useState<PendingProduct[] | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  useEffectLive(() => {
    let live = true
    void listPendingProductsAction().then((r) => {
      if (!live) return
      if (r.ok) {
        setRows(r.data)
        setError('')
      } else setError(r.message)
    })
    return () => {
      live = false
    }
  }, [reload])
  const review = async (id: number, approve: boolean) => {
    const r = await reviewProductAction(id, approve)
    notify(r.ok ? (approve ? 'Product approved.' : 'Product removed.') : r.message)
    if (r.ok) setReload((n) => n + 1)
  }
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Product review</h2>
          <p>Approved products appear in the shop right away.</p>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {rows && rows.length === 0 && (
        <EmptyState title="No products awaiting review" text="New farm products appear here." />
      )}
      {rows && rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
            <thead>
              <tr>
                <th style={cell}>Product</th>
                <th style={cell}>Farm</th>
                <th style={cell}>Category</th>
                <th style={cell}>Price</th>
                <th style={cell}>Stock</th>
                <th style={cell}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td style={cell}>{p.name}</td>
                  <td style={cell}>{p.farm}</td>
                  <td style={cell}>{p.category}</td>
                  <td style={cell}>${p.price.toFixed(2)}</td>
                  <td style={cell}>{p.stock}</td>
                  <td style={cell}>
                    <button className="primary" onClick={() => void review(p.id, true)}>
                      Approve
                    </button>{' '}
                    <button onClick={() => void review(p.id, false)}>Reject</button>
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

import { listSellerOrdersAction, type SellerOrders } from './seller-actions'

function SellerOrdersLive({ mode }: { mode: 'orders' | 'sales' }) {
  const [data, setData] = useState<SellerOrders | null>(null)
  const [error, setError] = useState('')
  useEffectLive(() => {
    void listSellerOrdersAction().then((r) => {
      if (r.ok) setData(r.data)
      else setError(r.message)
    })
  }, [])
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  const sold = (data?.lines ?? []).filter((l) => l.status !== 'CANCELLED')
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {mode === 'sales' && (
        <div className="ws-stats">
          <Stat label="TOTAL SALES" value={data ? '$' + data.sales.toFixed(2) : '…'} help="Paid orders, not cancelled" />
          <Stat label="ITEMS SOLD" value={String(sold.reduce((n, l) => n + l.qty, 0))} help="Units across orders" />
          <Stat label="ORDERS" value={String(new Set(sold.map((l) => l.orderNo)).size)} help="Orders with your products" />
        </div>
      )}
      <section className="ws-panel">
        {data && data.lines.length === 0 && (
          <EmptyState title="No orders yet" text="Orders with your products appear here after customers pay." />
        )}
        {data && data.lines.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
              <thead>
                <tr>
                  <th style={cell}>Order</th>
                  <th style={cell}>Product</th>
                  <th style={cell}>Qty</th>
                  <th style={cell}>Total</th>
                  <th style={cell}>Status</th>
                  <th style={cell}>Placed</th>
                </tr>
              </thead>
              <tbody>
                {data.lines.map((l, i) => (
                  <tr key={l.orderNo + i}>
                    <td style={cell}>{l.orderNo}</td>
                    <td style={cell}>{l.name}</td>
                    <td style={cell}>{l.qty}</td>
                    <td style={cell}>${l.total.toFixed(2)}</td>
                    <td style={cell}>{l.status.replace(/_/g, ' ')}</td>
                    <td style={cell}>{new Date(l.createdAt).toLocaleString()}</td>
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

import { updateSellerProductAction } from './seller-actions'

async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('bad image'))
      i.src = url
    })
    const scale = Math.min(1, 720 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no canvas')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good Morning' : h < 18 ? 'Good Afternoon' : 'Good Evening'
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  )
}

import {
  listAdminAccountsAction,
  listAdminMembersAction,
  resetAccountPasswordAction,
  type AdminAccount,
  type AdminMember,
} from './admin-actions'

function AdminAccountsLive() {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<AdminAccount[] | null>(null)
  const [error, setError] = useState('')
  const [temp, setTemp] = useState<{ name: string; password: string } | null>(null)
  const [busy, setBusy] = useState('')
  const load = (q: string) => {
    void listAdminAccountsAction(q).then((r) => {
      if (r.ok) {
        setRows(r.data)
        setError('')
      } else setError(r.message)
    })
  }
  useEffectLive(() => {
    load('')
  }, [])
  const reset = async (account: AdminAccount) => {
    if (!window.confirm(`Give ${account.name} a new temporary password? Their old password will stop working.`)) return
    setBusy(account.id)
    const r = await resetAccountPasswordAction(account.id)
    setBusy('')
    if (r.ok) setTemp({ name: account.name, password: r.data.tempPassword })
    else setError(r.message)
  }
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Accounts</h2>
          <p>Find a customer or farmer by name, phone number or email. Give them a temporary password if they forgot theirs.</p>
        </div>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          load(query)
        }}
        style={{ display: 'flex', gap: 8, margin: '0 0 16px' }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name, phone or email"
          aria-label="Search accounts"
          style={{ flex: 1, padding: '10px 12px', border: '1px solid #eadfd3', borderRadius: 10 }}
        />
        <button className="primary" type="submit">
          Search
        </button>
      </form>
      {temp && (
        <Notice title={`Temporary password for ${temp.name}`}>
          <b style={{ fontSize: 22, letterSpacing: 2 }}>{temp.password}</b>
          <br />
          Tell them this password by phone or Telegram and ask them to sign in. It is shown only once.
        </Notice>
      )}
      {error && <p role="alert">{error}</p>}
      {rows && rows.length === 0 && <EmptyState title="No accounts found" text="Try a different name, phone number or email." />}
      {rows && rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
            <thead>
              <tr>
                <th style={cell}>Name</th>
                <th style={cell}>Phone</th>
                <th style={cell}>Email</th>
                <th style={cell}>Type</th>
                <th style={cell}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td style={cell}>{a.name}</td>
                  <td style={cell}>{a.phone ? (a.phone.startsWith('855') ? `0${a.phone.slice(3)}` : `+${a.phone}`) : '—'}</td>
                  <td style={cell}>{a.email || '—'}</td>
                  <td style={cell}>{a.role.charAt(0) + a.role.slice(1).toLowerCase()}</td>
                  <td style={cell}>
                    {a.role === 'CUSTOMER' || a.role === 'SELLER' ? (
                      <button className="secondary" disabled={busy === a.id} onClick={() => void reset(a)}>
                        {busy === a.id ? 'Working…' : 'New password'}
                      </button>
                    ) : null}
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

function AdminMembersLive() {
  const [rows, setRows] = useState<AdminMember[] | null>(null)
  const [error, setError] = useState('')
  useEffectLive(() => {
    let live = true
    void listAdminMembersAction().then((r) => {
      if (!live) return
      if (r.ok) setRows(r.data)
      else setError(r.message)
    })
    return () => {
      live = false
    }
  }, [])
  const cell = { padding: '10px 12px', textAlign: 'left' as const, borderBottom: '1px solid #eadfd3' }
  const manage = async (id: string, action: 'cancel' | 'extend') => {
    if (action === 'cancel' && !window.confirm('End this membership now?')) return
    const r = await manageMembershipAction(id, action, 30)
    if (!r.ok) return setError(r.message)
    setError('')
    setRows((list) =>
      (list ?? []).map((m) =>
        m.id === id ? { ...m, expiresAt: r.data.expiresAt, active: new Date(r.data.expiresAt) > new Date() } : m,
      ),
    )
  }
  const label = (tier: string) => tier.charAt(0) + tier.slice(1).toLowerCase()
  return (
    <section className="ws-panel">
      <div className="ws-panel-head">
        <div>
          <h2>Members</h2>
          <p>Everyone who joined a Meatigo membership appears here after their payment is confirmed.</p>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {rows && rows.length === 0 && (
        <EmptyState title="No members yet" text="Members appear here after their payment is confirmed." />
      )}
      {rows && rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
            <thead>
              <tr>
                <th style={cell}>Member</th>
                <th style={cell}>Plan</th>
                <th style={cell}>Joined</th>
                <th style={cell}>Expires</th>
                <th style={cell}>Free deliveries used</th>
                <th style={cell}>Status</th>
                <th style={cell}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td style={cell}>
                    {m.name}
                    <br />
                    <small>{m.email}</small>
                  </td>
                  <td style={cell}>{label(m.tier)}</td>
                  <td style={cell}>{new Date(m.startsAt).toLocaleDateString()}</td>
                  <td style={cell}>{new Date(m.expiresAt).toLocaleDateString()}</td>
                  <td style={cell}>{m.freeDeliveriesUsed}</td>
                  <td style={cell}>
                    <Badge tone={m.active ? 'success' : 'warning'}>{m.active ? 'Active' : 'Expired'}</Badge>
                  </td>
                  <td style={cell}>
                    <button onClick={() => void manage(m.id, 'extend')}>+30 days</button>{' '}
                    {m.active && <button onClick={() => void manage(m.id, 'cancel')}>End now</button>}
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

import { BrandLogo } from './brand-logo'
import { t } from './i18n'
