import {
  APIError,
  type Access,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload'

import productsData from '../app/(frontend)/products.json'

const productIds = new Set((productsData as Array<{ id: number }>).map((product) => product.id))

const ownReviews: Access = ({ req }) => {
  if (req.user?.collection !== 'users') return false
  if (req.user.accountType === 'admin') return true
  return { author: { equals: req.user.id } }
}

const prepareReview: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (req.user?.collection !== 'users') return data
  if (!data) throw new APIError('Review details are required.', 400)
  const productId = Number(
    operation === 'create' ? data.productId : (originalDoc as { productId?: number })?.productId,
  )
  if (!productIds.has(productId)) throw new APIError('That product is not available.', 400)

  const previous = originalDoc as { rating?: number; comment?: string } | undefined
  const rating = Number(data.rating ?? previous?.rating)
  const comment = String(data.comment ?? previous?.comment ?? '').trim()
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw new APIError('Choose a rating from 1 to 5.', 400)
  if (comment.length < 10 || comment.length > 800)
    throw new APIError('Write a review between 10 and 800 characters.', 400)

  if (operation === 'create') {
    const previousReview = await req.payload.find({
      collection: 'reviews',
      where: { and: [{ author: { equals: req.user.id } }, { productId: { equals: productId } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    })
    if (previousReview.totalDocs) throw new APIError('You have already reviewed this product.', 409)

    const purchases = await req.payload.find({
      collection: 'orders',
      where: {
        and: [
          { customer: { equals: req.user.id } },
          { 'items.productId': { equals: productId } },
          { status: { in: ['delivered', 'completed'] } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    })
    data.author = req.user.id
    data.reviewerName = String(req.user.fullName ?? 'Meatigo customer')
    data.verifiedPurchase = purchases.totalDocs > 0
  }
  data.productId = productId
  data.rating = rating
  data.comment = comment
  return data
}

export const Reviews: CollectionConfig = {
  slug: 'reviews',
  admin: {
    group: 'Marketplace',
    useAsTitle: 'title',
    defaultColumns: ['productId', 'author', 'rating', 'verifiedPurchase', 'createdAt'],
  },
  access: {
    create: ({ req }) => req.user?.collection === 'users',
    read: () => true,
    update: ownReviews,
    delete: ownReviews,
  },
  hooks: {
    beforeValidate: [prepareReview],
  },
  fields: [
    { name: 'productId', type: 'number', required: true, index: true },
    { name: 'author', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'reviewerName', type: 'text', required: true, maxLength: 100 },
    { name: 'rating', type: 'number', required: true, min: 1, max: 5 },
    { name: 'title', type: 'text', maxLength: 100 },
    { name: 'comment', type: 'textarea', required: true, minLength: 10, maxLength: 800 },
    {
      name: 'verifiedPurchase',
      type: 'checkbox',
      defaultValue: false,
      access: {
        create: () => false,
        update: ({ req }) => req.user?.collection === 'users' && req.user.accountType === 'admin',
      },
    },
  ],
  timestamps: true,
  versions: false,
}
