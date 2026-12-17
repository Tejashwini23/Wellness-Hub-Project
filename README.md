# Project Wellness Hub

Wellness Hub is an Expo and React Native app for tracking habits, mood, expenses, and wellness activities. Authentication and app data are backed by Supabase.

## Requirements

- Node.js and npm
- A Supabase project
- Supabase project URL and anon/publishable key

## Run the app

Create `project/.env` with your Supabase project settings:

```env
EXPO_PUBLIC_SUPABASE_URL=your-supabase-project-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Then install dependencies and start Expo:

```sh
cd project
npm ci
npm run dev
```

Use `npm run build:web` to export the web app and `npm run lint` to run Expo lint.

## Supabase setup

Apply the SQL migrations in `supabase/migrations` to your Supabase project. Configure the Supabase Auth redirect allow list for the web app URL ending in `/auth/reset-password`. For native builds, allow the `myapp://auth/reset-password` redirect URI.

### Account deletion

The Profile screen calls the `delete-account` Supabase Edge Function. The function verifies the caller's access token, deletes only that authenticated user's Supabase Auth account, and relies on the schema's cascading foreign keys to remove their app data.

Deploy it from the repository root with the Supabase CLI linked to your project:

```sh
supabase functions deploy delete-account
```

The function needs `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in its server-side environment. Never put the service role key in the app or commit it to the repository. Account deletion will fail until the function is deployed and configured.
