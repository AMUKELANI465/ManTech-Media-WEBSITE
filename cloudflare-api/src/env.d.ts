interface Env {
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  CLERK_SECRET_KEY?: string;
  EDITOR_USER_IDS?: string;
  APPROVER_USER_IDS?: string;
  SITE_ORIGINS?: string;
  SITE_URL?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  ENQUIRY_TO_EMAIL?: string;
  TURNSTILE_SECRET_KEY?: string;
  REACTION_HASH_SECRET?: string;
  DRAFT_LIMITER?: RateLimit;
  ENQUIRY_LIMITER?: RateLimit;
  REACTION_LIMITER?: RateLimit;
  EDITORIAL_DB?: D1Database;
  PAYSTACK_SECRET_KEY?: string;
  DOWNLOAD_TOKEN_SECRET?: string;
  CHECKOUT_LIMITER?: RateLimit;
  LIBRARY_FILES?: R2Bucket;
}
