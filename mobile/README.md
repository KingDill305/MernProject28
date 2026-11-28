# Quad — mobile app

React Native (Expo SDK 58, Expo Router) client for the same Express/MongoDB API
the web app uses. Every call is async `fetch` with JSON bodies (`src/lib/api.js`).

## Run it on your phone

1. Install **Expo Go** from the App Store / Play Store.
2. Point the app at the deployed API: create `mobile/.env` with
   ```
   EXPO_PUBLIC_API_URL=https://mern.lampkaushalpagadala.com
   ```
   That is the deployed server. No trailing slash, and not localhost.
3. ```bash
   cd mobile
   npm install
   npx expo start
   ```
4. Scan the QR code with your phone camera (iOS) or the Expo Go app (Android).
   If your phone and laptop are on different networks (e.g. UCF Wi-Fi), use
   `npx expo start --tunnel`.

## Screens

| Screen | File | API calls |
|---|---|---|
| Log in | `src/app/login.js` | `POST /api/login` (401 wrong password, 403 unverified email) |
| Create account | `src/app/register.js` | `POST /api/register`, `POST /api/resend-verification` |
| Reset password | `src/app/forgot-password.js` | `POST /api/forgot-password` |
| Events tab (All campus / My clubs / Going / Past) | `src/app/(tabs)/index.js` | `GET /api/events?userId&view` |
| Clubs tab (search) | `src/app/(tabs)/clubs.js` | `GET /api/clubs?userId&search` |
| Profile tab (my clubs, log out) | `src/app/(tabs)/profile.js` | `GET /api/clubs?mine=member` |
| Event details: RSVP, +1s, guest list, comments | `src/app/event/[code].js` | `GET /api/events/:code`, `POST …/rsvp`, `GET/POST …/comments` |
| Club details: join/leave, events, members; officers: new event, make/remove officer, delete club | `src/app/club/[id].js` | `GET /api/clubs/:id`, `POST …/join`, `POST …/leave`, `POST …/role`, `DELETE /api/clubs/:id` |
| Start a club (club leaders and admins) | `src/app/club-new.js` | `POST /api/clubs` |
| New event (club officers) | `src/app/event-new.js` | `POST /api/events` |
| Admin tab (admins only): stats, users, clubs | `src/app/(tabs)/admin.js` | `GET /api/admin/stats`, `/users`, `/clubs`, `PUT …/role`, `DELETE …` |
| Add / edit user (admins) | `src/app/admin-user.js` | `POST /api/admin/users`, `PUT /api/admin/users/:id` |

Officers can also cancel an event from its screen. Editing an event's details is on the web app.

The logged-in user `{ id, FirstName, LastName, Role, token }` is saved with AsyncStorage, so
the app stays logged in between launches. `src/app/_layout.js` uses
`Stack.Protected` to show only the login screens until someone logs in.
