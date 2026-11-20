import {
  APIError,
  type Access,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload'

import productsData from '../app/(frontend)/products.json'

type CatalogProduct = {
  id: number
  name: string
  price: number
}

const catalog = new Map((productsData as CatalogProduct[]).map((product) => [product.id, product]))

const isAppUser = (
  user: unknown,
): user is { id: string | number; collection: 'users'; accountType?: string } =>
  !!user && typeof user === 'object' && 'collection' in user && user.collection === 'users'

const ownOrders: Access = ({ req }) => {
  if (!isAppUser(req.user)) return false
  if (req.user.accountType === 'admin') return true
  return { customer: { equals: req.user.id } }
}

const prepareOrder: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  if (operation !== 'create' || !isAppUser(req.user)) return data
  if (!data) throw new APIError('Order details are required.', 400)

  const rawItems = Array.isArray(data.items) ? data.items : []
  if (!rawItems.length) throw new APIError('Add at least one item before placing an order.', 400)

  const items = rawItems.map((rawItem: Record<string, unknown>) => {
    const productId = Number(rawItem.productId)
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(rawItem.quantity))))
    const product = catalog.get(productId)
    if (!product || !Number.isFinite(quantity)) {
      throw new APIError('One or more order items are invalid.', 400)
    }
    return {
      productId,
      productName: product.name,
      quantity,
      unitPrice: product.price,
      lineTotal: Number((product.price * quantity).toFixed(2)),
    }
  })

  const area =
    data.deliveryArea === 'central' ? 'central' : data.deliveryArea === 'outer' ? 'outer' : null
  if (!area) throw new APIError('Choose a supported delivery area.', 400)

  const paymentMethod = ['ABA', 'WING', 'COD'].includes(String(data.paymentMethod))
    ? data.paymentMethod
    : null
  if (!paymentMethod) throw new APIError('Choose a valid payment method.', 400)

  const address = String(data.address ?? '').trim()
  const deliverySlot = String(data.deliverySlot ?? '').trim()
  if (address.length < 8 || address.length > 240)
    throw new APIError('Enter a complete delivery address.', 400)
  if (!deliverySlot || deliverySlot.length > 80)
    throw new APIError('Choose a valid delivery slot.', 400)

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0)
  const deliveryFee = area === 'central' && subtotal >= 75 ? 0 : area === 'central' ? 3 : 6

  return {
    ...data,
    customer: req.user.id,
    orderNumber: `MG-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    items,
    subtotal: Number(subtotal.toFixed(2)),
    deliveryFee,
    estimatedTotal: Number((subtotal + deliveryFee).toFixed(2)),
    status: 'placed',
    statusHistory: [
      {
        status: 'placed',
        occurredAt: new Date().toISOString(),
        note: 'Order received by Meatigo.',
      },
    ],
  }
}

export const Orders: CollectionConfig = {
  slug: 'orders',
  admin: {
    group: 'Marketplace',
    useAsTitle: 'orderNumber',
    defaultColumns: ['orderNumber', 'customer', 'status', 'estimatedTotal', 'createdAt'],
  },
  access: {
    create: ({ req }) => isAppUser(req.user) && req.context.marketplaceOrderCreate === true,
    read: ownOrders,
    update: ({ req }) => isAppUser(req.user) && req.user.accountType === 'admin',
    delete: ({ req }) => isAppUser(req.user) && req.user.accountType === 'admin',
  },
  hooks: {
    beforeValidate: [prepareOrder],
  },
  fields: [
    { name: 'orderNumber', type: 'text', required: true, unique: true, index: true },
    { name: 'customer', type: 'relationship', relationTo: 'users', required: true, index: true },
    {
      name: 'items',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        { name: 'productId', type: 'number', required: true },
        { name: 'productName', type: 'text', required: true },
        { name: 'quantity', type: 'number', required: true, min: 1, max: 20 },
        { name: 'unitPrice', type: 'number', required: true, min: 0 },
        { name: 'lineTotal', type: 'number', required: true, min: 0 },
      ],
    },
    { name: 'subtotal', type: 'number', required: true, min: 0 },
    { name: 'deliveryFee', type: 'number', required: true, min: 0 },
    { name: 'estimatedTotal', type: 'number', required: true, min: 0 },
    {
      name: 'deliveryArea',
      type: 'select',
      required: true,
      options: [
        { label: 'Central Phnom Penh', value: 'central' },
        { label: 'Outer Phnom Penh and Kandal', value: 'outer' },
      ],
    },
    { name: 'address', type: 'textarea', required: true, maxLength: 240 },
    { name: 'deliverySlot', type: 'text', required: true, maxLength: 80 },
    {
      name: 'paymentMethod',
      type: 'select',
      required: true,
      options: ['ABA', 'WING', 'COD'],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'placed',
      index: true,
      options: [
        { label: 'Placed', value: 'placed' },
        { label: 'Supplier confirmed', value: 'confirmed' },
        { label: 'Preparing', value: 'preparing' },
        { label: 'Delivery arranged', value: 'delivery-arranged' },
        { label: 'Out for delivery', value: 'out-for-delivery' },
        { label: 'Delivered', value: 'delivered' },
        { label: 'Completed', value: 'completed' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
    },
    {
      name: 'statusHistory',
      type: 'array',
      fields: [
        {
          name: 'status',
          type: 'select',
          required: true,
          options: [
            'placed',
            'confirmed',
            'preparing',
            'delivery-arranged',
            'out-for-delivery',
            'delivered',
            'completed',
            'cancelled',
          ],
        },
        { name: 'occurredAt', type: 'date', required: true },
        { name: 'note', type: 'text', maxLength: 180 },
      ],
    },
  ],
  timestamps: true,
  versions: false,
}
