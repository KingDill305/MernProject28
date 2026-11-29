# Admin & club-leader roles: setup and presentation demo

## How the roles work

| Role | Who | Can |
|---|---|---|
| **Student** | Everyone who registers | Browse and join clubs, RSVP, comment |
| **Club leader** | Students an admin promotes | Everything above, plus **start clubs** and post/cancel events for them |
| **Admin** | Set from the server once, then from the admin page | Everything, on any club or event, plus the **Admin** page/tab |

Logging in now returns a signed token (JWT). The web and mobile apps send it as
`Authorization: Bearer <token>`. The server looks the user up on every protected
request, so revoking club-leader access takes effect immediately.

## One-time setup on the DigitalOcean droplet

```bash
cd ~/MernProject28 && git pull
cd server && npm install            # adds jsonwebtoken
```

Add a secret to `server/.env` (any long random string):

```bash
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(32).toString('hex'))" >> .env
```

Restart the API (however you run it, e.g. `pm2 restart all`), then rebuild the web app
(`cd ../frontend && npm install && npm run build`) and copy `dist/` to where it's served.

Make yourself the first admin (register normally first, verify your email):

```bash
cd ~/MernProject28/server && node scripts/make-admin.js <your-login>
```

Everyone already logged in must log in once more (old sessions have no token).

## Practice on your own computer

Runs the whole site locally with a throwaway practice database: no database password needed,
nothing touches the live site, and everything is wiped when you stop it.

```bash
cd server && npm run dev:local      # terminal 1: practice API with the UCF sample data
cd frontend && npm run dev          # terminal 2: website at http://localhost:5173
```

Terminal 1 prints three ready-to-use logins (`admin`, `leader1`, `student1`) and their
practice password. Verification and password-reset emails are printed in terminal 1
instead of being sent, so you can copy the link from there.
Remember the class rule: the real presentation must use the live site, not localhost.

## Sample UCF clubs and events

Fill the site with 13 real UCF organizations (Knight Hacks, Hack@UCF, SHPE, SWE, Pre-Med AMSA,
FSA, Knight-Thon, Volunteer UCF, CAB, Club Rugby, Rock Climbing, Ultimate, Transfer Knights)
and about 36 made-up events over the next three weeks: general body meetings, socials,
workshops, practices and games, with RSVPs and comments already on them.

```bash
cd ~/MernProject28/server && node scripts/seed-ucf.js --officer leader1
```

`--officer leader1` makes your demo leader an officer of every sample club, so they can post
events for them. Leave it off if you don't want that. Event dates are counted from the day you
run it, so run it a day or two before presenting. Running it again adds nothing new.
To remove all the sample data: `node scripts/seed-ucf.js --reset`.

## Accounts to prepare before presenting

Create these from the Admin page → **Add User** (they skip email verification):

| Username | Role | Used for |
|---|---|---|
| `admin` (you) | Admin | Admin demo |
| `leader1` | Club leader | Starting a club and posting an event |
| `student1` | Student | Joining a club and RSVPing |

Keep a fresh email inbox handy for the "register + verify email" step.

## Before you present: checklist

Run these the day before, on the real domain (the class rule is no localhost demos).

- [ ] **Deployed?** `curl -i https://mern.lampkaushalpagadala.com/api/me` returns **401**, not 404.
      A 404 means the droplet is still on the old code: do the one-time setup above.
- [ ] You can log in as `admin` and see **Admin** in the top bar.
- [ ] `leader1` and `student1` exist (see the table above), plus one spare club with an upcoming event.
- [ ] A fresh email inbox is open in a browser tab for the verification step.
- [ ] The mobile app (emulator or phone) is logged in as `student1` and points at the domain.
- [ ] SwaggerHub is open with the API spec loaded and an admin token copied.
- [ ] `cd server && npm test` passes on your laptop (39 tests). Screenshot it as a backup slide.
- [ ] Lighthouse (Chrome DevTools, desktop and mobile) on the login and events pages: 95+ on performance and accessibility.
- [ ] Slides and a screen recording of this demo are on a USB stick, in case the Wi-Fi fails.

## 12-minute run of show

| Time | Who | What |
|---|---|---|
| 0:00–3:00 | everyone | Title, members and roles, tech stack, Gantt, ERD, use case, class and sequence diagrams (quickly) |
| 3:00–9:00 | demo drivers | Steps 1–7 below |
| 9:00–10:30 | everyone | Good, bad, ugly; advice to future students; AI disclosure |
| 10:30–12:00 | everyone | Questions slide |

## Demo script (about 6 minutes of the 12)

**1. Email verification + password reset (web, ~1 min)**
1. Register a new account with a real email. Show the "check your email" message.
2. Try to log in, show the "Verify your email first" error (403).
3. Open the email, click the link, log in. Mention Forgot password uses the same email flow.

**2. Admin page (web, ~2 min)** (log in as `admin`)
1. Click **Admin** in the top bar. Point out the stats cards.
2. Search for the account you just registered. Click **Make Club Leader**.
3. Click **Edit** on a user, change their name, save. Show the role dropdown.
4. **Add User**: create a quick account to show admin-created accounts.
5. Click **Delete** on that account, confirm.
6. Switch to the **Clubs** tab: every club with its officers; admins can edit or delete any club.

**3. Club leader (web, ~1.5 min)** (log in as `leader1`)
1. Clubs → **Start a Club**. Pick an icon and color, create it. You're its officer.
2. **New Event** on the club page, fill it in, watch the poster preview, post it.
3. Log in as a student and show there is no "Start a Club" button,
   just "Ask an admin for club-leader access".

**4. Revoke (web, ~30 s)**
Back as admin, **Revoke Leader** on `leader1`. Their existing clubs stay,
but they can no longer start new ones (the server returns 403).

**5. Mobile (~1.5 min)**
1. As `student1`: Clubs tab → open the new club → **Join Club** → open the event → RSVP **Going** → comment.
2. As `admin`: the **Admin** tab appears (hidden for everyone else). Make someone a club
   leader from the phone and show it on the web page after a refresh.
3. As `leader1` (or after re-granting): Clubs tab → **Start a Club**, club → **New Event**.

**6. SwaggerHub (~30 s)**
Setup (once): on app.swaggerhub.com click **Create New → Import and Document API**, upload
`docs/openapi.yaml`, and save it. In the demo:
Show `POST /api/login` returning `token` and `Role`, then `GET /api/admin/users`
with `Authorization: Bearer <token>` (401 without it, 403 with a student's token).

**7. Unit tests (~15 s)**
`cd server && npm test`: every endpoint has at least one test, including all the admin routes.

## What each demo step proves (rubric)

| Rubric item | Where you show it |
|---|---|
| Email verification on sign-up (5) | Step 1: register, blocked login, click the email link |
| Password recovery (5) | Step 1: Forgot password, then the reset email |
| API endpoint via SwaggerHub (5) | Step 6 |
| Unit tests, one per endpoint (5) | Step 7 |
| Web app, all key features (10) | Steps 2–4 |
| Mobile app, all key features (10) | Step 5 |
| Remote database, domain name, DigitalOcean | Point at the URL bar; mention MongoDB Atlas |
| Extra credit: extra integrations | Resend email, Google Calendar and .ics export, JWT roles |

## Quick API check with curl

```bash
API=https://your-domain.com
TOKEN=$(curl -s -X POST $API/api/login -H 'Content-Type: application/json' \
  -d '{"Login":"admin","Password":"..."}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl -s $API/api/admin/stats -H "Authorization: Bearer $TOKEN"
```
