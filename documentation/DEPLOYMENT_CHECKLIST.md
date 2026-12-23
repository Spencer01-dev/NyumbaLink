# Deployment checklist

## Before deployment
- [ ] Run all SQL migrations in order in a staging Supabase project.
- [ ] Review and complete RLS and storage policies.
- [ ] Add Supabase profile-provisioning trigger/function or trusted onboarding endpoint.
- [ ] Ensure admin role cannot be self-assigned.
- [ ] Implement property image upload flow and private verification storage.
- [ ] Add authenticated property edit, submit-for-review and image management endpoints.
- [ ] Add inquiry ownership checks and private tenant data handling.
- [ ] Fix search query filters using verified PostgREST relationship filters or backend joins.
- [ ] Implement M-Pesa Daraja STK Push, callback validation, idempotency and reconciliation.
- [ ] Add automated tests for roles, ownership, referral attribution and duplicate commission prevention.
- [ ] Add logging, monitoring, backups, rate limits and abuse reporting.
- [ ] Publish reviewed privacy notice, terms and landlord commission agreement.
- [ ] Confirm regulatory requirements with Kenyan professionals and relevant authorities.

## Vercel
- Root directory: `frontend`
- Build command: `npm run build`
- Add `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Render
- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Add backend environment variables from `.env.example`.
- Configure CORS for the actual frontend domain.
