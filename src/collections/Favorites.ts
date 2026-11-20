import {
  APIError,
  type Access,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload'

import productsData from '../app/(frontend)/products.json'

const productIds = new Set((productsData as Array<{ id: number }>).map((product) => product.id))

const ownFavorites: Access = ({ req }) => {
  if (req.user?.collection !== 'users') return false
  if (req.user.accountType === 'admin') return true
  return { user: { equals: req.user.id } }
}

const prepareFavorite: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || req.user?.collection !== 'users') return data
  if (!data) throw new APIError('Favorite details are required.', 400)
  const productId = Number(data.productId)
  if (!productIds.has(productId)) throw new APIError('That product is not available.', 400)
  const existing = await req.payload.find({
    collection: 'favorites',
    where: { and: [{ user: { equals: req.user.id } }, { productId: { equals: productId } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  })
  if (existing.totalDocs) throw new APIError('This product is already in your favorites.', 409)
  return { ...data, user: req.user.id, productId }
}

export const Favorites: CollectionConfig = {
  slug: 'favorites',
  admin: {
    group: 'Marketplace',
    useAsTitle: 'productId',
  },
  access: {
    create: ({ req }) => req.user?.collection === 'users',
    read: ownFavorites,
    update: () => false,
    delete: ownFavorites,
  },
  hooks: {
    beforeValidate: [prepareFavorite],
  },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'productId', type: 'number', required: true, index: true },
  ],
  timestamps: true,
  versions: false,
}
