// Lists customer accounts, and lets you lock (or unlock) chosen ones. Nothing is deleted.
//   npx tsx scripts/manage-accounts.ts                       -> list accounts (no changes)
//   npx tsx scripts/manage-accounts.ts --lock a@x.com,012345678   -> lock these accounts
//   npx tsx scripts/manage-accounts.ts --unlock a@x.com           -> unlock them again
// A locked account cannot log in or reset its password. Admin and staff accounts are never touched.
import { prisma } from '../src/lib/prisma.js'
import { normalizePhone } from '../src/lib/phone.js'

const args = process.argv.slice(2)
const flag = args.find((a) => a === '--lock' || a === '--unlock')
const list = flag ? (args[args.indexOf(flag) + 1] ?? '') : ''

const users = await prisma.user.findMany({
  select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
  orderBy: { createdAt: 'asc' },
})

if (!flag) {
  console.log('STATE   ROLE      CREATED     NAME / EMAIL / PHONE')
  for (const u of users) {
    const shownEmail = u.email.endsWith('@phone.meatigo.local') ? '' : u.email
    console.log(
      `${u.isActive ? 'active ' : 'LOCKED '} ${u.role.padEnd(9)} ${u.createdAt.toISOString().slice(0, 10)}  ${u.name} | ${shownEmail} | ${u.phone ?? ''}`,
    )
  }
  console.log(`\n${users.length} accounts. To lock some: npx tsx scripts/manage-accounts.ts --lock "email-or-phone,email-or-phone"`)
} else {
  const wanted = list.split(',').map((s) => s.trim()).filter(Boolean)
  if (!wanted.length) {
    console.log('Give at least one email or phone number, separated by commas.')
  }
  for (const w of wanted) {
    const phone = w.includes('@') ? null : normalizePhone(w)
    const user = users.find((u) => (w.includes('@') ? u.email.toLowerCase() === w.toLowerCase() : phone && u.phone === phone))
    if (!user) { console.log(`not found:  ${w}`); continue }
    if (user.role === 'ADMIN' || user.role === 'STAFF') { console.log(`skipped (${user.role} accounts are never changed):  ${w}`); continue }
    await prisma.user.update({ where: { id: user.id }, data: { isActive: flag === '--unlock' } })
    console.log(`${flag === '--lock' ? 'locked  ' : 'unlocked'}  ${user.name} (${w})`)
  }
}
await prisma.$disconnect()
