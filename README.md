# RapidAid SOS Platform

Role-based SOS emergency web app with live tracking, responder coordination, and hospital routing.

## Setup
1. Copy `.env.example` -> `.env.local`
2. Fill all required values (especially MongoDB + Google Maps keys)
3. Install dependencies:
   - `npm install`
4. Start dev server:
   - `npm run dev`
5. Optional realtime service:
   - `cd backend && cp .env.example .env && npm install && npm run dev`
6. Open:
   - `http://localhost:3000`

## Required Environment Variables
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `MONGODB_URI`
- `MONGODB_DB`
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
- `NEXT_PUBLIC_ENABLE_GOOGLE_MAPS`
- `NEXT_PUBLIC_REALTIME_URL`
- `REALTIME_SERVER_URL`
- `REALTIME_SERVER_SECRET`

## Current Role Routes
- User: `/user-dashboard`
- Volunteer: `/volunteer-dashboard`
- Driver: `/driver-dashboard`
- Driver signup: `/driver/register`
- Admin: `/admin-dashboard`

## Architecture
See [Phase 1 Blueprint](./docs/PHASE1_STACK_AND_FLOW.md).
