import 'server-only'

import axios from 'axios'
import { cookies } from 'next/headers'

const http = axios.create({
  baseURL: process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 15000,
})

export class ExpressApiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ExpressApiError'
  }
}

// Calls the Express API as the signed-in user (token comes from the login cookie)
export async function expressApi<T>(
  method: 'get' | 'post',
  path: string,
  body?: unknown,
): Promise<T> {
  const token = (await cookies()).get('meatigo-token')?.value
  if (!token) throw new ExpressApiError('Sign in to continue.')
  try {
    const { data } = await http.request({
      method,
      url: path,
      data: body,
      headers: { Authorization: `Bearer ${token}` },
    })
    return data.data as T
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (!error.response) throw new ExpressApiError('Cannot reach the server. Please try again.')
      throw new ExpressApiError(error.response.data?.error?.message ?? 'Something went wrong.')
    }
    throw new ExpressApiError('Something went wrong.')
  }
}
