import React, { useState, useEffect, useMemo } from 'react';
import { Star, CheckCircle2, MessageSquarePlus, X } from 'lucide-react';
import { reviewsService, type ProductReview } from '../../services/reviews.service';

interface ProductReviewsSectionProps {
  productRef: string;
  productName: string;
  domain?: string;
  initialRating?: number;
  initialReviewsCount?: number;
  availableSizes?: string[];
  currentUserId?: string | null;
  currentUserName?: string | null;
  showNotification?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  productRef,
  productName,
  domain = 'th3ee.in',
  initialRating = 5.0,
  initialReviewsCount = 0,
  availableSizes = ['S', 'M', 'L', 'XL', 'XXL'],
  currentUserId,
  currentUserName,
  showNotification
}) => {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [name, setName] = useState(currentUserName || '');
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [sizePurchased, setSizePurchased] = useState(availableSizes[2] || availableSizes[0] || 'L');
  const [fitFeedback, setFitFeedback] = useState<'Runs Small' | 'True to Size' | 'Oversized Fit'>('Oversized Fit');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (currentUserName && !name) {
      setName(currentUserName);
    }
  }, [currentUserName]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reviewsService
      .getProductReviews(productRef)
      .then((list) => {
        if (active) setReviews(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productRef]);

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return {
        avg: initialReviewsCount > 0 ? Number(initialRating || 5.0) : 5.0,
        total: initialReviewsCount || 0,
        breakdown: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, pct: 0 }))
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const avg = Math.round((sum / reviews.length) * 10) / 10;
    const breakdown = [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => r.rating === star).length;
      return {
        star,
        count,
        pct: Math.round((count / reviews.length) * 100)
      };
    });
    return { avg, total: reviews.length, breakdown };
  }, [reviews, initialRating, initialReviewsCount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (comment.trim().length < 5) {
      setFormError('Please write at least a short sentence about your experience.');
      return;
    }

    setSubmitting(true);
    const res = await reviewsService.submitReview({
      productRef,
      customerName: name.trim(),
      rating,
      title: title.trim(),
      comment: comment.trim(),
      sizePurchased,
      fitFeedback,
      customerId: currentUserId || null
    });
    setSubmitting(false);

    if (!res.success) {
      setFormError(res.error || 'Could not publish your review.');
      return;
    }

    const updated = await reviewsService.getProductReviews(productRef);
    setReviews(updated);
    setTitle('');
    setComment('');
    setRating(5);
    setShowForm(false);
    showNotification?.('Thank you! Your review is now live.', 'success');
  };

  return (
    <section className="pt-8 sm:pt-10 border-t border-neutral-200 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="text-lg sm:text-xl font-black uppercase text-neutral-900">CUSTOMER REVIEWS</h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Real fit &amp; fabric feedback from TH3EE patrons on {domain}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-800">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span>
              {stats.avg.toFixed(1)} / 5.0 ({stats.total} {stats.total === 1 ? 'REVIEW' : 'REVIEWS'})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="bg-neutral-900 hover:bg-[#E51E2B] text-white font-mono text-xs font-bold uppercase px-4 py-2 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <MessageSquarePlus className="w-3.5 h-3.5" />}
            <span>{showForm ? 'Cancel' : 'Write a Review'}</span>
          </button>
        </div>
      </div>

      {/* Rating Breakdown Summary */}
      {reviews.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-neutral-50 border border-neutral-200 p-4 sm:p-5">
          <div className="sm:col-span-4 flex flex-col justify-center items-start sm:items-center sm:border-r border-neutral-200 sm:pr-4">
            <div className="text-3xl sm:text-4xl font-black text-neutral-900">{stats.avg.toFixed(1)}</div>
            <div className="flex items-center gap-1 mt-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-4 h-4 ${s <= Math.round(stats.avg) ? 'text-amber-500 fill-amber-500' : 'text-neutral-300'}`}
                />
              ))}
            </div>
            <span className="text-[11px] font-mono text-neutral-500 mt-1">
              Based on {stats.total} {stats.total === 1 ? 'review' : 'reviews'}
            </span>
          </div>

          <div className="sm:col-span-8 space-y-1.5 justify-center flex flex-col">
            {stats.breakdown.map((b) => (
              <div key={b.star} className="flex items-center gap-2.5 text-xs font-mono">
                <span className="w-8 font-bold text-neutral-700">{b.star}★</span>
                <div className="flex-1 h-2 bg-neutral-200 overflow-hidden">
                  <div className="h-full bg-amber-500 transition-all" style={{ width: `${b.pct}%` }} />
                </div>
                <span className="w-10 text-right text-neutral-500 text-[11px]">{b.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Write a Review Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border-2 border-neutral-900 p-4 sm:p-6 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
            <h4 className="font-black uppercase text-sm text-neutral-900">Review {productName}</h4>
            <span className="text-[10px] text-neutral-500 uppercase">240 GSM Streetwear Feedback</span>
          </div>

          <div>
            <label className="block font-bold uppercase text-neutral-700 mb-1.5">Your Rating *</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= (hoverRating || rating);
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star className={`w-6 h-6 transition-colors ${active ? 'text-amber-500 fill-amber-500' : 'text-neutral-300'}`} />
                  </button>
                );
              })}
              <span className="ml-2 text-[11px] font-bold text-neutral-600">{rating} / 5 Stars</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold uppercase text-neutral-700 mb-1">Your Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Arjun Reddy"
                className="w-full p-2.5 border border-neutral-300 bg-neutral-50 focus:outline-none focus:border-neutral-900"
                required
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-neutral-700 mb-1">Size Purchased</label>
              <select
                value={sizePurchased}
                onChange={(e) => setSizePurchased(e.target.value)}
                className="w-full p-2.5 border border-neutral-300 bg-neutral-50 font-bold"
              >
                {availableSizes.map((sz) => (
                  <option key={sz} value={sz}>
                    Size {sz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase text-neutral-700 mb-1">How Did It Fit?</label>
              <select
                value={fitFeedback}
                onChange={(e) => setFitFeedback(e.target.value as any)}
                className="w-full p-2.5 border border-neutral-300 bg-neutral-50 font-bold"
              >
                <option value="Oversized Fit">Oversized Fit (Perfect)</option>
                <option value="True to Size">True to Size</option>
                <option value="Runs Small">Runs Small</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold uppercase text-neutral-700 mb-1">Review Headline</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Heavyweight 240 GSM fabric & crisp print"
              className="w-full p-2.5 border border-neutral-300 bg-neutral-50 focus:outline-none focus:border-neutral-900"
            />
          </div>

          <div>
            <label className="block font-bold uppercase text-neutral-700 mb-1">Your Review *</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share thoughts on fabric weight, print quality, drop-shoulder fit, and delivery..."
              className="w-full p-2.5 border border-neutral-300 bg-neutral-50 focus:outline-none focus:border-neutral-900 font-sans"
              required
            />
          </div>

          {formError && <p className="text-[11px] font-bold text-[#E51E2B]">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 border border-neutral-300 text-neutral-700 font-bold uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-[#E51E2B] hover:bg-neutral-900 text-white font-bold uppercase transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Submit Review'}
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="bg-neutral-50 border border-neutral-200 p-6 text-center text-xs text-neutral-500">
          Loading customer reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-neutral-50 border border-neutral-200 p-6 sm:p-8 text-center space-y-2.5">
          <Star className="w-7 h-7 text-neutral-300 mx-auto" />
          <h4 className="text-xs font-bold uppercase text-neutral-700">Be the first to review {productName}</h4>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Tried this 240 GSM drop? Share your fit and fabric experience to help fellow patrons pick their size.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((rev) => (
            <article key={rev.id} className="bg-white border border-neutral-200 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${s <= rev.rating ? 'text-amber-500 fill-amber-500' : 'text-neutral-200'}`}
                      />
                    ))}
                  </div>
                  {rev.title && (
                    <h4 className="text-xs sm:text-sm font-black text-neutral-900 mt-1">{rev.title}</h4>
                  )}
                </div>
                <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                  {new Date(rev.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <p className="text-xs text-neutral-700 font-sans leading-relaxed">{rev.comment}</p>

              <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                <div className="flex items-center gap-1.5 font-bold text-neutral-800">
                  <span>{rev.customerName}</span>
                  {rev.verifiedPurchase && (
                    <span className="inline-flex items-center gap-0.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] uppercase">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Verified Buyer
                    </span>
                  )}
                </div>

                {(rev.sizePurchased || rev.fitFeedback) && (
                  <span className="text-neutral-500">
                    {rev.sizePurchased ? `Size ${rev.sizePurchased}` : ''}
                    {rev.sizePurchased && rev.fitFeedback ? ' • ' : ''}
                    {rev.fitFeedback || ''}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
