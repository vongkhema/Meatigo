'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  confirmPaymentAction,
  listAdminPaymentsAction,
  rejectPaymentAction,
  type AdminPayment,
} from './admin-actions'

const filters = [
  { value: 'AWAITING_VERIFICATION', label: 'Needs checking' },
  { value: 'PENDING', label: 'Waiting for customer' },
  { value: 'PAID', label: 'Paid' },
  { value: '', label: 'All' },
]

export default function AdminPayments() {
  const [filter, setFilter] = useState('AWAITING_VERIFICATION')
  const [payments, setPayments] = useState<AdminPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    const result = await listAdminPaymentsAction(filter)
    setLoading(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setError('')
    setPayments(result.data)
  }, [filter])

  useEffect(() => {
    setLoading(true)
    void load()
    const timer = setInterval(() => void load(), 10000)
    return () => clearInterval(timer)
  }, [load])

  const confirm = async (id: string) => {
    setBusyId(id)
    const result = await confirmPaymentAction(id)
    setBusyId('')
    if (!result.ok) setError(result.message)
    else void load()
  }

  const reject = async (id: string) => {
    const reason = window.prompt('Reason for rejecting (optional):') ?? undefined
    setBusyId(id)
    const result = await rejectPaymentAction(id, reason)
    setBusyId('')
    if (!result.ok) setError(result.message)
    else void load()
  }

  return (
    <main className="page-main">
      <div className="page-hero">
        <div className="shell">
          <h1>Payment verification</h1>
          <p>Check your ABA app, then confirm the payments you received.</p>
        </div>
      </div>
      <section className="shell">
        <div className="panel">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            {filters.map((item) => (
              <button
                key={item.value}
                className={filter === item.value ? 'primary' : undefined}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
            <button onClick={() => void load()}>Refresh</button>
          </div>

          {error && (
            <p className="checkout-global-error" role="alert">
              {error === 'Please log in' || error === 'Sign in to continue.'
                ? 'Please sign in as an admin on the main site first.'
                : error}
            </p>
          )}
          {loading && <p>Loading payments…</p>}
          {!loading && !error && payments.length === 0 && <p>No payments here.</p>}

          {payments.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Note</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} style={{ borderTop: '1px solid #ddd' }}>
                      <td>{payment.orderNo}</td>
                      <td>
                        {payment.customerName}
                        <br />
                        <small>{payment.customerEmail}</small>
                      </td>
                      <td>${payment.amount.toFixed(2)}</td>
                      <td>{payment.status.replaceAll('_', ' ')}</td>
                      <td>
                        <small>{payment.note ?? ''}</small>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {payment.status !== 'PAID' && (
                          <>
                            <button
                              className="primary"
                              disabled={busyId === payment.id}
                              onClick={() => void confirm(payment.id)}
                            >
                              Confirm
                            </button>{' '}
                            <button
                              disabled={busyId === payment.id}
                              onClick={() => void reject(payment.id)}
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
