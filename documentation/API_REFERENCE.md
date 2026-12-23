# API reference (starter)

Base: `/api/v1`

## Health
- `GET /health`

## Properties
- `GET /properties?estate=Kiirua&min_rent=3000&max_rent=15000`
- `GET /properties/featured`
- `GET /properties/{property_id}`
- `POST /properties` (landlord bearer token)
- `GET /properties/landlord/mine` (landlord bearer token)

## Inquiries
- `POST /inquiries`
- `POST /inquiries/{inquiry_id}/whatsapp-click`
- `PATCH /inquiries/{inquiry_id}/status` (landlord/admin)
- `POST /inquiries/{inquiry_id}/confirm-rental` (landlord/admin, active commission agreement required)

## Landlord
- `GET /landlord/dashboard`
- `GET /landlord/inquiries`
- `GET /landlord/commissions`

## Admin
- `GET /admin/dashboard`
- `GET /admin/properties/pending`
- `POST /admin/properties/{property_id}/approve`
- `POST /admin/properties/{property_id}/reject`

## Advertising and payments
- `GET /advertising/packages`
- `POST /advertising/purchase` (currently disabled pending Daraja integration)
- `POST /payments/mpesa/stk-push` (placeholder; returns 501)
- `POST /payments/mpesa/callback` (placeholder; does not confirm payments)

Use `Authorization: Bearer <Supabase access token>` for protected endpoints.
