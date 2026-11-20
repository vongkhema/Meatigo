import 'server-only'

import { cookies } from 'next/headers'
import type { AuthCollectionSlug } from 'payload'

import type { AppUserView } from '@/lib/auth-types'
import { getPayloadClient } from '@/lib/payload'

const SESSION_COOKIE = 'app-session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7

type Credentials = {
  email: string
  password: string
}

type SignUpDetails = Credentials & {
  fullName: string
  accountType: AppUserView['accountType']
}

const toUserView = (user: Record<string, unknown>): AppUserView => ({
  id: user.id as number | string,
  fullName: String(user.fullName ?? ''),
  email: String(user.email ?? ''),
  accountType:
    user.accountType === 'admin' ? 'admin' : user.accountType === 'seller' ? 'seller' : 'customer',
  sellerStatus: ['pending', 'approved', 'rejected', 'suspended'].includes(String(user.sellerStatus))
    ? (user.sellerStatus as AppUserView['sellerStatus'])
    : 'not-applicable',
})

export function createAppAuth(appUserCollection: AuthCollectionSlug) {
  const setSession = async (token: string) => {
    const cookieStore = await cookies()
    cookieStore.set(SESSION_COOKIE, token, {
      httpOnly: true,
      maxAge: SESSION_MAX_AGE,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
  }

  const login = async ({ email, password }: Credentials) => {
    const payload = await getPayloadClient()
    const result = await payload.login({
      collection: appUserCollection,
      data: { email, password },
      overrideAccess: false,
    })

    if (!result.token || !result.user || result.user.collection !== appUserCollection) {
      throw new Error('Unable to start your session.')
    }

    await setSession(result.token)
    return toUserView(result.user as unknown as Record<string, unknown>)
  }

  return {
    async signUp({ fullName, email, password, accountType }: SignUpDetails) {
      const payload = await getPayloadClient()
      await payload.create({
        collection: appUserCollection,
        data: { fullName, email, password, accountType },
        overrideAccess: false,
      })
      return login({ email, password })
    },

    login,

    async logout() {
      const cookieStore = await cookies()
      cookieStore.delete(SESSION_COOKIE)
    },

    async currentUser(): Promise<AppUserView | null> {
      const token = (await cookies()).get(SESSION_COOKIE)?.value
      if (!token) return null

      const payload = await getPayloadClient()
      const authHeaders = new Headers({ Authorization: `JWT ${token}` })
      const { user } = await payload.auth({ headers: authHeaders })
      if (!user || user.collection !== appUserCollection) return null

      return toUserView(user as unknown as Record<string, unknown>)
    },
  }
}

export const appAuth = createAppAuth('users')

export async function currentAppUserDocument() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
  return user?.collection === 'users' ? user : null
}
