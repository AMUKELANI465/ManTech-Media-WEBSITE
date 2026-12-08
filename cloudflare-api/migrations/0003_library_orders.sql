-- Mantech Media Library: Paystack orders.
-- Migration 0003: adds one table. It does not alter or delete existing data.
--
-- One row per checkout attempt. The Worker creates it as "pending" before
-- sending the buyer to Paystack, and marks it "paid" only after Paystack's
-- verify API confirms the payment, the amount and the currency.
--
-- reference      Our unguessable order reference, also used with Paystack.
-- amount_cents   The price charged, in cents (R80.00 = 8000).
-- status         pending | paid | failed | review (amount or currency did
--                not match: never delivered automatically).
-- downloads      How many times the PDF was downloaded (capped by the Worker).
-- buyer_emailed_at / editor_emailed_at
--                Set once, so a payment is never emailed twice.
--
-- Apply with:
--   npx wrangler d1 migrations apply mantech-editorial --local    (development)
--   npx wrangler d1 migrations apply mantech-editorial --remote   (production, after review)

CREATE TABLE library_orders (
    reference TEXT PRIMARY KEY,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    email TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    currency TEXT NOT NULL DEFAULT 'ZAR',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'review')),
    paystack_id TEXT,
    created_at TEXT NOT NULL,
    paid_at TEXT,
    downloads INTEGER NOT NULL DEFAULT 0,
    buyer_emailed_at TEXT,
    editor_emailed_at TEXT
);

CREATE INDEX library_orders_status ON library_orders (status, created_at);
