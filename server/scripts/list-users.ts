import { prisma } from '../src/lib/prisma.js'
const users = await prisma.user.findMany({ select: { email: true, role: true, createdAt: true }, orderBy: { createdAt: 'asc' } })
for (const u of users) console.log(u.role.padEnd(9), u.email)
await prisma.$disconnect()
