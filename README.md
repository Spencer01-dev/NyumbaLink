# NyumbaLink

Property discovery and landlord marketing marketplace. Initial launch: Kiirua, Meru County.

## Included
- Next.js App Router + TypeScript frontend
- FastAPI REST backend
- Supabase Auth integration pattern
- PostgreSQL migrations for profiles, locations, properties, inquiries, referrals, commissions, advertising, payments, verification and audit logs
- Public property search and detail pages
- Landlord listing/dashboard starter
- Admin moderation/dashboard starter
- WhatsApp inquiry link with tracked referral reference
- Commission calculation and advertising package API foundations

## Important status
This is a development MVP starter, not a production-certified marketplace. Before accepting real users or payments:
1. Complete and test Supabase RLS policies.
2. Configure Supabase Auth redirect URLs and storage policies.
3. Implement and test the Safaricom Daraja callback verification and reconciliation.
4. Obtain Kenyan legal advice about estate-agent registration, commission agreements and data-protection obligations.
5. Add monitoring, backups, rate limits, anti-fraud controls and privacy/terms pages.

## Requirements
- Node.js 20+
- Python 3.11+
- Supabase project
- Git

## 1. Database
In Supabase SQL Editor, run files in order:
`backend/migrations/001_core.sql` through `010_grants_storage.sql`, or run `backend/supabase_setup.sql` once, which contains all of them.

The migrations create the core schema. Review `007_security.sql` carefully and extend policies before production. Do not expose the service-role key in the browser.

## 2. Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

For local development without Supabase credentials, public read endpoints that need the database will return a configuration error. Configure `.env` first.

## 3. Frontend
```bash
cd frontend
npm install
copy .env.example .env.local
npm run dev
```
Open http://localhost:3000.

## 4. Supabase setup
- Enable the desired authentication providers.
- Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and backend-only `SUPABASE_SERVICE_ROLE_KEY`.
- Set the frontend public URL and backend API URL.
- Create a private `property-media` bucket. Add storage policies that only allow authenticated landlords to upload into their own folder; public reads should be limited to approved listing media.
- Create a separate private bucket for landlord verification documents.

## 5. M-Pesa
The payment endpoint in this starter is intentionally a safe integration placeholder. Do not treat an STK push request or browser redirect as proof of payment. Implement Daraja OAuth, STK Push, callback validation, idempotency and reconciliation before enabling paid promotions.

## Project structure
```
NyumbaLink/
  frontend/
  backend/
  documentation/
```

## Core workflow
Landlord registers -> creates draft -> submits listing -> admin approves -> listing becomes public -> tenant submits inquiry / opens WhatsApp -> referral is tracked -> landlord confirms qualifying rental -> commission is recorded -> payment is reconciled.

A WhatsApp click is not proof of a sent message or a completed rental. The platform records the click and unique referral reference; the parties must confirm the rental under their agreement.
