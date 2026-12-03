import { prisma } from '../src/lib/prisma.js'

const field = process.env.IMG_FIELD
if (!field) throw new Error('IMG_FIELD is missing')

const map: Record<number, string> = {
  39: '/products/39.svg',
  42: '/products/42.svg',
  43: '/products/43.svg',
  44: '/products/44.svg',
  45: '/products/45.svg',
  46: '/products/46.svg',
  47: '/products/47.svg',
  48: '/products/48.svg',
  49: '/products/49.svg',
  51: '/products/salmon-steak-portions.png',
  52: '/products/salmon-fillet-portions.png',
}

for (const [id, url] of Object.entries(map)) {
  await prisma.product.update({ where: { id: Number(id) }, data: { [field]: url } as any })
  console.log('updated', id, url)
}
await prisma.$disconnect()
