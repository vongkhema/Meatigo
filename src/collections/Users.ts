import {
  APIError,
  type Access,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
} from 'payload'

const isSelf: Access = ({ req }) => {
  if (req.user?.collection === 'admins') return true
  if (req.user?.collection !== 'users') return false
  if (req.user.accountType === 'admin') return true
  return { id: { equals: req.user.id } }
}

const protectAccountRole: CollectionBeforeChangeHook = ({ data, operation, req }) => {
  if (operation === 'create') {
    if (req.user?.collection !== 'admins') {
      data.accountType = data.accountType === 'seller' ? 'seller' : 'customer'
      data.sellerStatus = data.accountType === 'seller' ? 'pending' : 'not-applicable'
    }
  } else if (
    req.user?.collection !== 'admins' &&
    (req.user?.collection !== 'users' || req.user.accountType !== 'admin')
  ) {
    delete data.accountType
    delete data.sellerStatus
  }
  return data
}

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: ({ req }) => req.user?.collection === 'admins',
    create: () => true,
    delete: ({ req }) =>
      req.user?.collection === 'admins' ||
      (req.user?.collection === 'users' && req.user.accountType === 'admin'),
    read: isSelf,
    update: isSelf,
  },
  admin: {
    group: 'Marketplace',
    useAsTitle: 'fullName',
  },
  auth: true,
  hooks: {
    beforeChange: [protectAccountRole],
    beforeValidate: [
      ({ data, operation }) => {
        if (
          operation === 'create' &&
          (typeof data?.password !== 'string' || data.password.length < 8)
        ) {
          throw new APIError('Password must be at least 8 characters.', 400)
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'fullName',
      type: 'text',
      required: true,
      validate: (value: unknown) =>
        typeof value === 'string' && value.trim().length >= 2
          ? true
          : 'Enter a full name with at least 2 characters.',
    },
    {
      name: 'accountType',
      type: 'select',
      defaultValue: 'customer',
      required: true,
      options: [
        { label: 'Customer', value: 'customer' },
        { label: 'Farm or supplier', value: 'seller' },
        { label: 'Marketplace administrator', value: 'admin' },
      ],
      access: {
        update: ({ req }) =>
          req.user?.collection === 'admins' ||
          (req.user?.collection === 'users' && req.user.accountType === 'admin'),
      },
      saveToJWT: true,
    },
    {
      name: 'sellerStatus',
      type: 'select',
      defaultValue: 'not-applicable',
      options: [
        { label: 'Not applicable', value: 'not-applicable' },
        { label: 'Pending review', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Suspended', value: 'suspended' },
      ],
      access: {
        update: ({ req }) =>
          req.user?.collection === 'admins' ||
          (req.user?.collection === 'users' && req.user.accountType === 'admin'),
      },
      saveToJWT: true,
    },
    {
      name: 'phone',
      type: 'text',
    },
    {
      name: 'businessName',
      type: 'text',
    },
    {
      name: 'province',
      type: 'select',
      options: ['Phnom Penh', 'Kandal', 'Kampot', 'Kep', 'Siem Reap', 'Other'],
    },
  ],
  versions: false,
}
