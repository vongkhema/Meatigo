export type AppUserView = {
  id: number | string
  fullName: string
  email: string
  accountType: 'customer' | 'seller' | 'admin'
  sellerStatus?: 'not-applicable' | 'pending' | 'approved' | 'rejected' | 'suspended'
}
