import axios from 'axios'

const API_BASE_URL = '/api/farmer'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach JWT Bearer token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('meatigo_farmer_token')
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('meatigo_farmer_token')
        localStorage.removeItem('meatigo_farmer_user')
        localStorage.removeItem('meatigo_farmer_shop')
        // Redirect to login if not already on login page
        if (!window.location.hash.includes('/login') && !window.location.hash.includes('/register')) {
          window.location.hash = '#/login?expired=1'
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api
