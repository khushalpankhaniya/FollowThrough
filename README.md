# FollowThrough

**Plan less. Follow through more.**

A calm, offline-first personal productivity planner across Web (React + Vite PWA) and Mobile (React Native + Expo), backed by Supabase.

## Repository Structure

- `web/` — React + TypeScript + Vite web application and installable PWA (`followthrough-web`)
- `app/` — React Native + Expo mobile application with local notifications (`followthrough-app`)
- `supabase/` — Database SQL migrations (`0001_init.sql` – `0004_reminders.sql`) and Edge Functions

## Getting Started

### Web (`web/`)
```bash
cd web
cp .env.example .env
npm install
npm run dev
```

### Mobile (`app/`)
```bash
cd app
cp .env.example .env
npm install
npm start
```
