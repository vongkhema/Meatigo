export type AppUserView = {
  id: number | string
  fullName: string
  email: string
  accountType: 'customer' | 'seller' | 'admin'
  sellerStatus?: 'not-applicable' | 'pending' | 'approved' | 'rejected' | 'suspended'
  phone?: string
  businessName?: string
  businessDescription?: string
  province?: string
  membershipTier?: string
  isSuspended?: boolean
}
