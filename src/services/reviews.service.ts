import { supabase, isSupabaseConfigured } from '../lib/supabase';

export interface ProductReview {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  sizePurchased?: string;
  fitFeedback?: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export const reviewsService = {
  async getProductReviews(productRef: string): Promise<ProductReview[]> {
    if (!productRef || !isSupabaseConfigured()) return [];
    try {
      const { data, error } = await supabase.rpc('get_product_reviews', {
        p_product_ref: productRef
      });
      if (!error && Array.isArray(data)) {
        return data.map((r: any) => ({
          id: r.id,
          productId: r.productId,
          customerName: r.customerName || 'TH3EE Customer',
          rating: Number(r.rating || 5),
          title: r.title || '',
          comment: r.comment || '',
          sizePurchased: r.sizePurchased || undefined,
          fitFeedback: r.fitFeedback || undefined,
          verifiedPurchase: Boolean(r.verifiedPurchase),
          createdAt: r.createdAt
        }));
      }
    } catch (err) {
      console.warn('Failed to fetch product reviews:', err);
    }
    return [];
  },

  async submitReview(params: {
    productRef: string;
    customerName: string;
    rating: number;
    title: string;
    comment: string;
    sizePurchased?: string;
    fitFeedback?: string;
    customerId?: string | null;
  }): Promise<{
    success: boolean;
    reviewId?: string;
    verifiedPurchase?: boolean;
    averageRating?: number;
    reviewsCount?: number;
    error?: string;
  }> {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Backend is not configured.' };
    }
    try {
      const { data, error } = await supabase.rpc('submit_product_review', {
        p_product_ref: params.productRef,
        p_customer_name: params.customerName,
        p_rating: params.rating,
        p_review_title: params.title,
        p_review_text: params.comment,
        p_size_purchased: params.sizePurchased || null,
        p_fit_feedback: params.fitFeedback || null,
        p_customer_id: params.customerId || null
      });
      if (error) {
        return { success: false, error: error.message || 'Could not submit review.' };
      }
      if (!data?.success) {
        return { success: false, error: data?.error || 'Could not submit review.' };
      }
      return {
        success: true,
        reviewId: data.reviewId,
        verifiedPurchase: Boolean(data.verifiedPurchase),
        averageRating: Number(data.averageRating ?? params.rating),
        reviewsCount: Number(data.reviewsCount ?? 1)
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Unexpected error submitting review.' };
    }
  }
};
