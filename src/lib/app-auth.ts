import 'server-only'

import { cookies } from 'next/headers'
import type { AppUserView } from '@/lib/auth-types'
import { getFallbackStore, type StoredUser } from '@/lib/fallback-store'
import { getSupabaseAdminClient, getSupabaseAnonClient, isSupabaseConfigured } from '@/lib/supabase'

const SESSION_COOKIE = 'app-session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7

type Credentials = {
  email: string
  password: string
}

type SignUpDetails = Credentials & {
  fullName: string
  accountType: 'customer' | 'seller'
}

export type ProfilePatch = {
  fullName?: string
  phone?: string
  businessName?: string
  businessDescription?: string
  province?: string
  membershipTier?: string
}

const encoder = new TextEncoder()

function getAuthSecret(): string {
  return process.env.AUTH_SECRET?.trim() || 'meatigo-dev-session-secret-change-me'
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

async function hashPassword(password: string, saltHex?: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)))
    : crypto.getRandomValues(new Uint8Array(16))
  const salt = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256,
  )
  const hash = Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return { hash, salt }
}

async function signFallbackToken(userId: string): Promise<string> {
  const payload = toBase64Url(
    encoder.encode(JSON.stringify({ sub: userId, exp: Date.now() + SESSION_MAX_AGE * 1000 })),
  )
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(getAuthSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  return `${payload}.${toBase64Url(new Uint8Array(sig))}`
}

async function verifyFallbackToken(token: string): Promise<string | null> {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payload, sig] = parts
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(getAuthSecret()),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const sigBytes = fromBase64Url(sig)
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(payload),
    )
    if (!valid) return null
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as {
      sub?: string
      exp?: number
    }
    if (!decoded.sub || !decoded.exp || decoded.exp < Date.now()) return null
    return decoded.sub
  } catch {
    return null
  }
}

function profileRowToUserView(row: Record<string, unknown>): AppUserView {
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? row.fullName ?? ''),
    email: String(row.email ?? ''),
    accountType:
      row.account_type === 'admin' || row.accountType === 'admin'
        ? 'admin'
        : row.account_type === 'seller' || row.accountType === 'seller'
          ? 'seller'
          : 'customer',
    sellerStatus: ['pending', 'approved', 'rejected', 'suspended'].includes(
      String(row.seller_status ?? row.sellerStatus),
    )
      ? ((row.seller_status ?? row.sellerStatus) as AppUserView['sellerStatus'])
      : 'not-applicable',
    phone: row.phone ? String(row.phone) : undefined,
    businessName:
      row.business_name || row.businessName
        ? String(row.business_name ?? row.businessName)
        : undefined,
    businessDescription:
      row.business_description || row.businessDescription
        ? String(row.business_description ?? row.businessDescription)
        : undefined,
    province: row.province ? String(row.province) : undefined,
    membershipTier:
      row.membership_tier || row.membershipTier
        ? String(row.membership_tier ?? row.membershipTier)
        : undefined,
    isSuspended: Boolean(row.is_suspended ?? row.isSuspended),
  }
}

function storedUserToView(user: StoredUser): AppUserView {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    accountType: user.accountType,
    sellerStatus: user.sellerStatus,
    phone: user.phone,
    businessName: user.businessName,
    businessDescription: user.businessDescription,
    province: user.province,
    membershipTier: user.membershipTier,
    isSuspended: user.isSuspended,
  }
}

async function setSessionCookie(token: string) {
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    maxAge: SESSION_MAX_AGE,
    path: '/',
    sameSite: 'lax',
    secure:
      process.env.NODE_ENV === 'production' &&
      Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://')),
  })
}

export const appAuth = {
  async signUp({ fullName, email, password, accountType }: SignUpDetails): Promise<AppUserView> {
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = fullName.trim()
    const role: 'customer' | 'seller' = accountType === 'seller' ? 'seller' : 'customer'
    const sellerStatus = role === 'seller' ? 'pending' : 'not-applicable'

    if (isSupabaseConfigured()) {
      const supabaseAnon = getSupabaseAnonClient()
      const supabaseAdmin = getSupabaseAdminClient()

      const { data, error } = await supabaseAnon.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            account_type: role,
          },
        },
      })

      if (error) {
        if (/already|registered|exists/i.test(error.message)) {
          throw new Error('An account with this email already exists.')
        }
        throw new Error(error.message)
      }

      if (!data.user) {
        throw new Error('Unable to create your account.')
      }

      await supabaseAdmin.from('profiles').upsert(
        {
          id: data.user.id,
          full_name: cleanName,
          email: cleanEmail,
          account_type: role,
          seller_status: sellerStatus,
        },
        { onConflict: 'id' },
      )

      if (!data.session?.access_token) {
        const loginRes = await supabaseAnon.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (loginRes.error || !loginRes.data.session?.access_token) {
          throw new Error(
            'Account created. Please confirm your email address in your inbox, then sign in.',
          )
        }
        await setSessionCookie(loginRes.data.session.access_token)
      } else {
        await setSessionCookie(data.session.access_token)
      }

      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single()

      return profile
        ? profileRowToUserView(profile)
        : {
            id: data.user.id,
            fullName: cleanName,
            email: cleanEmail,
            accountType: role,
            sellerStatus,
          }
    }

    const store = getFallbackStore()
    for (const existing of store.users.values()) {
      if (existing.email === cleanEmail) {
        throw new Error('An account with this email already exists.')
      }
    }

    const id = crypto.randomUUID()
    const { hash, salt } = await hashPassword(password)
    const user: StoredUser = {
      id,
      fullName: cleanName,
      email: cleanEmail,
      accountType: role,
      sellerStatus,
      isSuspended: false,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    }
    store.users.set(id, user)
    await setSessionCookie(await signFallbackToken(id))
    return storedUserToView(user)
  },

  async login({ email, password }: Credentials): Promise<AppUserView> {
    const cleanEmail = email.trim().toLowerCase()

    if (isSupabaseConfigured()) {
      const supabaseAnon = getSupabaseAnonClient()
      const supabaseAdmin = getSupabaseAdminClient()

      const { data, error } = await supabaseAnon.auth.signInWithPassword({
        email: cleanEmail,
        password,
      })

      if (error || !data.user || !data.session?.access_token) {
        throw new Error('The email or password is incorrect.')
      }

      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single()

      if (profile?.is_suspended) {
        throw new Error('This account has been suspended. Contact Meatigo support.')
      }

      await setSessionCookie(data.session.access_token)

      return profile
        ? profileRowToUserView(profile)
        : {
            id: data.user.id,
            fullName: String(data.user.user_metadata?.full_name ?? cleanEmail.split('@')[0]),
            email: cleanEmail,
            accountType: data.user.user_metadata?.account_type === 'seller' ? 'seller' : 'customer',
            sellerStatus:
              data.user.user_metadata?.account_type === 'seller' ? 'pending' : 'not-applicable',
          }
    }

    const store = getFallbackStore()
    let found: StoredUser | undefined
    for (const u of store.users.values()) {
      if (u.email === cleanEmail) {
        found = u
        break
      }
    }
    if (!found) {
      throw new Error('The email or password is incorrect.')
    }
    const { hash } = await hashPassword(password, found.passwordSalt)
    if (hash !== found.passwordHash) {
      throw new Error('The email or password is incorrect.')
    }
    if (found.isSuspended) {
      throw new Error('This account has been suspended. Contact Meatigo support.')
    }

    await setSessionCookie(await signFallbackToken(String(found.id)))
    return storedUserToView(found)
  },

  async logout(): Promise<void> {
    const cookieStore = await cookies()
    cookieStore.delete(SESSION_COOKIE)
  },

  async currentUser(): Promise<AppUserView | null> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value
    if (!token) return null

    if (isSupabaseConfigured()) {
      try {
        const supabaseAnon = getSupabaseAnonClient()
        const supabaseAdmin = getSupabaseAdminClient()
        const { data, error } = await supabaseAnon.auth.getUser(token)
        if (error || !data.user) return null

        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single()

        if (!profile) {
          return {
            id: data.user.id,
            fullName: String(data.user.user_metadata?.full_name ?? data.user.email ?? ''),
            email: String(data.user.email ?? ''),
            accountType: 'customer',
            sellerStatus: 'not-applicable',
          }
        }
        if (profile.is_suspended) return null
        return profileRowToUserView(profile)
      } catch {
        return null
      }
    }

    const userId = await verifyFallbackToken(token)
    if (!userId) return null
    const user = getFallbackStore().users.get(userId)
    if (!user || user.isSuspended) return null
    return storedUserToView(user)
  },

  async updateProfile(userId: string, patch: ProfilePatch): Promise<AppUserView> {
    if (isSupabaseConfigured()) {
      const supabaseAdmin = getSupabaseAdminClient()
      const updatePayload: Record<string, unknown> = {}
      if (patch.fullName !== undefined) updatePayload.full_name = patch.fullName.trim()
      if (patch.phone !== undefined) updatePayload.phone = patch.phone.trim() || null
      if (patch.businessName !== undefined)
        updatePayload.business_name = patch.businessName.trim() || null
      if (patch.businessDescription !== undefined)
        updatePayload.business_description = patch.businessDescription.trim() || null
      if (patch.province !== undefined) updatePayload.province = patch.province || null
      if (patch.membershipTier !== undefined)
        updatePayload.membership_tier = patch.membershipTier || null

      const { data, error } = await supabaseAdmin
        .from('profiles')
        .update(updatePayload)
        .eq('id', userId)
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Unable to update your profile.')
      }
      return profileRowToUserView(data)
    }

    const store = getFallbackStore()
    const user = store.users.get(userId)
    if (!user) throw new Error('Account not found.')

    if (patch.fullName !== undefined && patch.fullName.trim().length >= 2) {
      user.fullName = patch.fullName.trim()
    }
    if (patch.phone !== undefined) user.phone = patch.phone.trim() || undefined
    if (patch.businessName !== undefined) user.businessName = patch.businessName.trim() || undefined
    if (patch.businessDescription !== undefined)
      user.businessDescription = patch.businessDescription.trim() || undefined
    if (patch.province !== undefined) user.province = patch.province || undefined
    if (patch.membershipTier !== undefined)
      user.membershipTier = patch.membershipTier || undefined

    store.users.set(userId, user)
    return storedUserToView(user)
  },
}
