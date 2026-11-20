'use client'

import React, { useState, useEffect } from 'react'
import {
  Star,
  MessageSquare,
  Filter,
  Check,
  Edit2,
  CornerDownRight,
  User,
  ThumbsUp,
  RefreshCw,
} from 'lucide-react'
import { Badge } from '../components/Badge'
import { useToast } from '../context/ToastContext'
import api from '../services/api'

export function ReviewsPage() {
  const toast = useToast()
  const [reviews, setReviews] = useState<any[]>([])
  const [stats, setStats] = useState({
    totalReviews: 0,
    avgScore: 5.0,
    distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    unrepliedCount: 0,
  })
  const [filterRating, setFilterRating] = useState<number | undefined>(undefined)
  const [filterReplied, setFilterReplied] = useState<'all' | 'replied' | 'unreplied'>('all')
  const [isLoading, setIsLoading] = useState(true)

  // Reply inline box state
  const [replyingReviewId, setReplyingReviewId] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchReviews = async () => {
    try {
      setIsLoading(true)
      const params: any = {}
      if (filterRating) params.rating = filterRating
      if (filterReplied !== 'all') params.filterReplied = filterReplied

      const res = await api.get('/reviews', { params })
      if (res.data.success) {
        setReviews(res.data.data.reviews)
        setStats(res.data.data.stats)
      }
    } catch {
      toast.error('Failed to load customer reviews.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchReviews()
  }, [filterRating, filterReplied])

  const handleOpenReply = (review: any) => {
    setReplyingReviewId(review.id)
    setReplyText(review.reply || '')
  }

  const handleSaveReply = async (reviewId: string) => {
    if (!replyText.trim()) {
      toast.error('Reply cannot be empty.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await api.post(`/reviews/${reviewId}/reply`, { reply: replyText.trim() })
      if (res.data.success) {
        toast.success('Your response was posted to the customer review.')
        setReplyingReviewId(null)
        setReplyText('')
        fetchReviews()
      }
    } catch (err: any) {
      toast.error('Failed to save reply.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Customer Reviews & Ratings
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Engage with verified food lovers, address feedback, and manage your reputation
          </p>
        </div>

        <button
          onClick={fetchReviews}
          className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          title="Refresh Reviews"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D70F64]' : ''}`} />
        </button>
      </div>

      {/* Ratings Overview Card */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        {/* Score Summary */}
        <div className="text-center md:text-left md:border-r border-gray-100 dark:border-gray-700 md:pr-6">
          <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
            Overall Farm Score
          </span>
          <div className="mt-2 flex items-center justify-center md:justify-start gap-3">
            <span className="text-5xl font-black text-gray-900 dark:text-white">
              {stats.avgScore.toFixed(1)}
            </span>
            <div>
              <div className="flex items-center text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 ${
                      s <= Math.round(stats.avgScore) ? 'fill-amber-400' : 'text-gray-300'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">Based on {stats.totalReviews} reviews</p>
            </div>
          </div>
        </div>

        {/* Star Distribution Breakdown */}
        <div className="space-y-1.5 md:col-span-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = (stats.distribution as any)[star] || 0
            const pct = stats.totalReviews > 0 ? Math.round((count / stats.totalReviews) * 100) : 0
            return (
              <div key={star} className="flex items-center gap-2 text-xs">
                <span className="w-12 font-bold text-gray-600 dark:text-gray-300 flex items-center gap-1">
                  {star} <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                </span>
                <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-10 text-right text-gray-400 font-mono text-[11px]">{count}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-gray-800 p-3 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
        {/* Star Rating Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setFilterRating(undefined)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              filterRating === undefined
                ? 'bg-[#D70F64] text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            All Ratings
          </button>
          {[5, 4, 3, 2, 1].map((stars) => (
            <button
              key={stars}
              onClick={() => setFilterRating(stars)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                filterRating === stars
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
              }`}
            >
              <span>{stars}</span>
              <Star className="w-3 h-3 fill-current" />
            </button>
          ))}
        </div>

        {/* Replied vs Unreplied Filter */}
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-750 p-1 rounded-xl text-xs font-bold">
          <button
            onClick={() => setFilterReplied('all')}
            className={`px-3 py-1 rounded-lg transition ${
              filterReplied === 'all'
                ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilterReplied('unreplied')}
            className={`px-3 py-1 rounded-lg transition flex items-center gap-1 ${
              filterReplied === 'unreplied'
                ? 'bg-white dark:bg-gray-800 text-[#D70F64] shadow-sm'
                : 'text-gray-500'
            }`}
          >
            <span>Unreplied</span>
            {stats.unrepliedCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#D70F64]" />
            )}
          </button>
          <button
            onClick={() => setFilterReplied('replied')}
            className={`px-3 py-1 rounded-lg transition ${
              filterReplied === 'replied'
                ? 'bg-white dark:bg-gray-800 text-emerald-600 shadow-sm'
                : 'text-gray-500'
            }`}
          >
            Replied
          </button>
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-gray-400">Loading reviews...</div>
        ) : reviews.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 p-12 text-center rounded-2xl border border-gray-100 dark:border-gray-700">
            <MessageSquare className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">No reviews found</h4>
            <p className="text-xs text-gray-400 mt-1">
              Try selecting a different rating filter.
            </p>
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-3"
            >
              {/* Review Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-pink-100 dark:bg-pink-950 text-[#D70F64] font-bold text-xs flex items-center justify-center">
                    {rev.customerName.charAt(0)}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                      {rev.customerName}
                    </h4>
                    <span className="text-[11px] text-gray-400">
                      Product: {rev.productName} • {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Star rating */}
                <div className="flex items-center text-amber-400">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= rev.rating ? 'fill-amber-400' : 'text-gray-200 dark:text-gray-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Comment */}
              <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed pl-12">
                "{rev.comment}"
              </p>

              {/* Vendor Reply Box or Existing Reply */}
              <div className="pl-12 pt-2">
                {rev.reply && replyingReviewId !== rev.id ? (
                  <div className="p-3.5 rounded-xl bg-pink-50/50 dark:bg-pink-950/20 border border-pink-100 dark:border-pink-900 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#D70F64]">
                        <CornerDownRight className="w-3.5 h-3.5" />
                        <span>Vendor Response:</span>
                      </div>
                      <button
                        onClick={() => handleOpenReply(rev)}
                        className="text-[11px] text-gray-500 hover:text-gray-900 dark:hover:text-white font-semibold flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 italic">
                      "{rev.reply}"
                    </p>
                    {rev.repliedAt && (
                      <span className="text-[10px] text-gray-400 block pt-1">
                        Replied on {new Date(rev.repliedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                ) : replyingReviewId === rev.id ? (
                  <div className="space-y-2 p-3 bg-gray-50 dark:bg-gray-750 rounded-xl border border-gray-200 dark:border-gray-600">
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300">
                      Write your reply to {rev.customerName}:
                    </label>
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Thank you for trusting our farm! We strive to maintain supreme freshness..."
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          setReplyingReviewId(null)
                          setReplyText('')
                        }}
                        className="px-3 py-1 text-xs text-gray-500 hover:text-gray-800"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSaveReply(rev.id)}
                        disabled={isSubmitting}
                        className="px-3 py-1.5 bg-[#D70F64] hover:bg-[#BF0E58] text-white text-xs font-bold rounded-lg shadow-sm"
                      >
                        {isSubmitting ? 'Posting...' : 'Post Reply'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => handleOpenReply(rev)}
                    className="text-xs font-bold text-[#D70F64] hover:underline flex items-center gap-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Reply to this Review
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
