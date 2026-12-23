# Implementation notes

## Roles
- tenant: public search, submit inquiries, manage own profile
- landlord: manage own properties, view inquiries and commission obligations
- admin: approve/reject listings, review verification, manage packages and reconcile records

Never trust a role supplied by a browser request. Assign admin roles through a controlled server-side process.

## Commission policy
The commission rate must be agreed in writing before a landlord's listing is marketed. Preserve the agreed rate and rental amount on each commission record. A commission should only be created once for a qualifying rental. Define attribution window, cancellation/refund handling, payment deadline and dispute process in the landlord agreement.

## Referral attribution
- Create inquiry and referral code server-side.
- Record website inquiry and WhatsApp click as different events.
- Put the referral code in the prefilled WhatsApp message.
- Do not claim that a WhatsApp click proves a message was sent.
- Confirm completed rentals with tenant follow-up and landlord confirmation.

## Security checklist
- Complete least-privilege RLS policies for every table.
- Keep service-role key on backend only.
- Validate Supabase JWT issuer, audience, signature and expiry.
- Use request schemas and rate limiting.
- Validate image MIME type, size and ownership.
- Keep identity/ownership documents in private storage.
- Verify M-Pesa callbacks and enforce idempotency.
- Add audit logging for admin actions.
- Add backups and monitoring.
