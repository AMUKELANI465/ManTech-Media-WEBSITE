interface Env {
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  CLERK_SECRET_KEY?: string;
  EDITOR_USER_IDS?: string;
  SITE_ORIGINS?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  ENQUIRY_TO_EMAIL?: string;
  TURNSTILE_SECRET_KEY?: string;
  DRAFT_LIMITER?: RateLimit;
  ENQUIRY_LIMITER?: RateLimit;
}
