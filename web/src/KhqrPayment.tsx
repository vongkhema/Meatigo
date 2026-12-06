'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  claimPaymentAction,
  createKhqrAction,
  paymentStatusAction,
  simulatePaidAction,
  type KhqrView,
} from './express-orders'

export default function KhqrPayment({
  orderNo,
  onPaid,
  onBack,
}: {
  orderNo: string
  onPaid: () => void
  onBack: () => void
}) {
  const [qr, setQr] = useState<KhqrView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [expired, setExpired] = useState(false)
  const paidRef = useRef(false)
  const onPaidRef = useRef(onPaid)

  useEffect(() => {
    onPaidRef.current = onPaid
  })

  const finish = useCallback(() => {
    if (paidRef.current) return
    paidRef.current = true
    onPaidRef.current()
  }, [])

  const loadQr = useCallback(async () => {
    setLoading(true)
    setError('')
    setExpired(false)
    const result = await createKhqrAction(orderNo)
    setLoading(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setQr(result.data)
  }, [orderNo])

  useEffect(() => {
    void loadQr()
  }, [loadQr])

  // Countdown until the QR expires
  useEffect(() => {
    if (!qr) return
    const tick = () => {
      const left = Math.max(0, Math.round((new Date(qr.expiresAt).getTime() - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left === 0) setExpired(true)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [qr])

  // Check every 3 seconds if the order has been paid
  useEffect(() => {
    if (!qr || expired) return
    const timer = setInterval(async () => {
      const result = await paymentStatusAction(orderNo)
      if (result.ok && result.data.paymentStatus === 'PAID') finish()
    }, 3000)
    return () => clearInterval(timer)
  }, [qr, expired, orderNo, finish])

  const claim = async () => {
    setError('')
    const result = await claimPaymentAction(orderNo)
    if (!result.ok) setError(result.message)
    else setSubmitted(true)
  }

  const simulate = async () => {
    setError('')
    const result = await simulatePaidAction(orderNo)
    if (!result.ok) setError(result.message)
    else finish()
  }

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const seconds = String(secondsLeft % 60).padStart(2, '0')

  return (
    <main className="page-main">
      <section className="shell" style={{ paddingTop: 32, paddingBottom: 60 }}>
        <div className="pay-card">
          <div className="pay-head">
            <small>Pay with ABA (KHQR) · Order {orderNo}</small>
            {qr && !loading ? (
              <strong>
                ${qr.amount.toFixed(2)} {qr.currency}
              </strong>
            ) : (
              <strong>Payment</strong>
            )}
          </div>
          <div className="pay-body">
            {loading && <p>Creating your KHQR code…</p>}
            {error && (
              <p className="checkout-global-error" role="alert">
                {error}
              </p>
            )}
            {qr && !loading && (
              <>
                <p style={{ margin: '0 0 12px', fontWeight: 700 }}>{qr.merchantName}</p>
                {expired ? (
                  <p>This QR code has expired.</p>
                ) : (
                  <>
                    <img src={qr.qrImage} alt="KHQR payment code" width={240} height={240} />
                    <div className="pay-timer">
                      Expires in {minutes}:{seconds}
                    </div>
                    <p className="pay-help">
                      Open the <strong>ABA Mobile</strong> app, tap <strong>Scan</strong>, and scan this code.
                    </p>
                  </>
                )}
              </>
            )}
          </div>
          <div className="pay-actions">
            {qr && !loading && expired && (
              <button className="primary" onClick={() => void loadQr()}>
                Create a new QR code
              </button>
            )}
            {qr && !loading && !expired &&
              (submitted ? (
                <p className="pay-wait">Thanks! We are waiting for the payment to be confirmed…</p>
              ) : (
                <button className="primary" onClick={() => void claim()}>
                  I have paid
                </button>
              ))}
            {qr?.simulation && !expired && (
              <button className="pay-link" onClick={() => void simulate()}>
                Demo: simulate bank payment
              </button>
            )}
            <button className="pay-link" onClick={onBack}>
              Back to checkout
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}
