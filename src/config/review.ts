export const FEEDBACK_API_URL = 'https://api.onemillionlines.com/api/extension-feedback';
export const FEEDBACK_EXTENSION = 'unlimited-pdf';

/** In-product review prompt configuration (local usage-gated star rating). */
export const REVIEW = {
  extensionId: FEEDBACK_EXTENSION,
  chromeStoreReviewUrl:
    'https://chromewebstore.google.com/detail/gdnoblmaknhjphmjaaobklolgmbmhacd/reviews',
  promptAfterUses: 3,
  feedbackEndpoint: FEEDBACK_API_URL,
} as const;

