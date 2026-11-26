import axios from 'axios'

const TOKEN_KEY = 'meatigo-token'

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export const setToken = (token: string) => {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {}
}
export const clearToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {}
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1',
  timeout: 20000,
})

// Send the login token with every request
http.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export class ApiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

// Calls the Express API and returns its "data". Throws ApiError with a friendly message.
export async function api<T>(
  method: 'get' | 'post',
  path: string,
  body?: unknown,
): Promise<T> {
  try {
    const { data } = await http.request({ method, url: path, data: body })
    return data.data as T
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (!error.response) throw new ApiError('Cannot reach the server. Please try again.')
      throw new ApiError(error.response.data?.error?.message ?? 'Something went wrong.')
    }
    throw new ApiError('Something went wrong.')
  }
}
