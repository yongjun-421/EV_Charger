# Verified wallet payments — 18 November 2026

This replaces the earlier OCPI checkout's confirmation-only demo payment. Charging remains simulated. Stripe runs only in its sandbox, and paying a new OCPI bill really deducts the app's test wallet balance. No real money or operator settlement is involved.

## Setup

Use matching keys from your own Stripe sandbox. Never send a secret key through chat or put it in the mobile app.

In `C:/evcms-web/ev-charging-backend/.env`:

```dotenv
STRIPE_WALLET_ENABLED=true
STRIPE_SECRET=sk_test_your_own_key
# Optional local webhook listener signing secret:
STRIPE_WEBHOOK_SECRET=
```

In ignored `C:/EV_Charger/.env.local`:

```dotenv
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_own_key
```

Run `php artisan config:clear` in the backend folder and restart Laravel and Expo after saving the keys. Stripe is already installed in the development client; there is no added native dependency. The inherited hardcoded publishable key has been removed. With no valid test key the application still opens, but top-ups report that Stripe is not configured. Live keys are rejected for the new flow.

Migrations `2026_11_18_000001_add_verified_wallet_payments.php` and `2026_11_18_000002_link_wallet_top_ups_to_customers.php` are additive and have been applied to this local database. They preserve old sessions and balances.

## Phone acceptance

1. Profile -> Wallet -> Top Up. Enter RM20 and tap Pay with card. Choose an existing saved card in PaymentSheet or enter a new card. Cards added using Wallet -> Add New Card share the same locked Stripe customer identity with the top-up. Saved-card access uses an owner-scoped CustomerSession; the app never receives card numbers or CVC. An older anonymous pending top-up continues with its original payment parameters; finish it or use Back to cancel it before starting a new saved-card top-up.
2. For a new card, use Stripe's sandbox card `4242 4242 4242 4242`, a future expiry and any three-digit CVC. Verify RM20 is added exactly once, a payment reference appears and the Amount field resets to 0. Entering the next amount must not reset it again for the same receipt. Reopen and confirm no second credit.
3. Start a NEW simulated charging session, stop it on Home and open its verified final bill. Confirm the wallet balance and bill amount. Pay with wallet and confirm the deduction.
4. Confirm the receipt reference/time, hidden Pay button, reduced wallet balance and Paid history status. Reopen the bill and verify the same receipt.
5. Verify insufficient funds leave a bill unpaid. A rejected/cancelled test-card payment must not add credit. Background/reopen during payment, and use Continue top-up rather than starting another. Pressing page Back, the top-left arrow or Android Back checks and cancels the unfinished top-up before leaving. If it already succeeded, its verified credit is kept. An unconfirmed cancellation stays on screen with an error and retains the request.

Historical `demo_paid_at` records retain their old confirmation without a new debit; checkout labels these as previous demo confirmations. To demonstrate wallet payment, use a new unpaid session. External provider CDR data remains unchanged; the app's payment receipt is a separate record.

## Implementation and limits

The backend freezes the top-up amount, sends Stripe an idempotency key, and credits only a retrieved PaymentIntent with matching ID, metadata, MYR amount and amount received, `livemode=false` and `status=succeeded`. Native success messages and browser redirects cannot create credit. Pending operations are kept for recovery; a new operation cannot replace an unresolved one. The app retains only request ID/amount locally, not card data or client secrets.

OCPI bill payment locks its saved verified bill and wallet, uses integer cents, and saves the debit, ledger transaction, payment reference and paid timestamp in one transaction. Repeated payments return the existing receipt. Client-supplied amounts cannot change a bill. Older clients without explicit wallet-payment consent cannot debit funds.

The old `/wallet/top-up` and `/payment/create-session` write routes return 410; the updated app uses `/wallet/top-ups`. Old browser top-up callbacks no longer credit a wallet. Member-only wallet routes reject guest/admin accounts.

An optional signed endpoint at `/api/mobile/wallet/stripe-webhook` accepts test `payment_intent.succeeded` events and re-verifies the known PaymentIntent. Local CLI example:

```powershell
stripe listen --events payment_intent.succeeded --forward-to http://127.0.0.1:8000/api/mobile/wallet/stripe-webhook
```

Copy the listener's signing secret into the backend environment and restart Laravel. Without a listener, reopening Top Up reconciles interrupted payments; Back also verifies the result before cancellation. The separate Recheck payment and Cancel unfinished top-up buttons have been removed. A request with no saved Stripe intent after 23 hours needs manual review instead of unsafe automatic recreation. Refunds, live payments and commercial settlement are outside this milestone.

References: [Stripe PaymentSheet](https://docs.stripe.com/payments/mobile/accept-payment?platform=react-native&type=payment), [idempotency](https://docs.stripe.com/api/idempotent_requests), [testing](https://docs.stripe.com/testing), [webhook signatures](https://docs.stripe.com/webhooks).

## Validation

Database integration checks cover exact/duplicate debits, insufficient/frozen wallets, transaction rollback, ownership, historical confirmations, pending/failed/mismatched/live Stripe results, cancellation, uncertain creation and duplicate signed events. Stripe responses are mocked; no real Stripe charge or user wallet mutation was performed by these tests. Phone acceptance with the user's own sandbox keys remains required.
