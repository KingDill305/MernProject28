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

## Accounts to prepare before presenting

Create these from the Admin page → **Add user** (they skip email verification):

| Username | Role | Used for |
|---|---|---|
| `admin` (you) | Admin | Admin demo |
| `leader1` | Club leader | Starting a club and posting an event |
| `student1` | Student | Joining a club and RSVPing |

Keep a fresh email inbox handy for the "register + verify email" step.

## Demo script (about 6 minutes of the 12)

**1. Email verification + password reset (web, ~1 min)**
1. Register a new account with a real email. Show the "check your email" message.
2. Try to log in, show the "Verify your email first" error (403).
3. Open the email, click the link, log in. Mention Forgot password uses the same email flow.

**2. Admin page (web, ~2 min)** (log in as `admin`)
1. Click **Admin** in the top bar. Point out the stats cards.
2. Search for the account you just registered. Click **Make club leader**.
3. Click **Edit** on a user, change their name, save. Show the role dropdown.
4. **Add user**: create a quick account to show admin-created accounts.
5. Click **Delete** on that account, confirm.
6. Switch to the **Clubs** tab: every club with its officers; admins can edit or delete any club.

**3. Club leader (web, ~1.5 min)** (log in as `leader1`)
1. Clubs → **Start a club**. Pick an icon and color, create it. You're its officer.
2. **New event** on the club page, fill it in, watch the poster preview, post it.
3. Log in as a student and show there is no "Start a club" button,
   just "Ask an admin for club-leader access".

**4. Revoke (web, ~30 s)**
Back as admin, **Revoke leader** on `leader1`. Their existing clubs stay,
but they can no longer start new ones (the server returns 403).

**5. Mobile (~1.5 min)**
1. As `student1`: Clubs tab → open the new club → **Join** → open the event → RSVP **Going** → comment.
2. As `admin`: the **Admin** tab appears (hidden for everyone else). Make someone a club
   leader from the phone and show it on the web page after a refresh.
3. As `leader1` (or after re-granting): Clubs tab → **Start a club**, club → **New event**.

**6. SwaggerHub (~30 s)**
Show `POST /api/login` returning `token` and `Role`, then `GET /api/admin/users`
with `Authorization: Bearer <token>` (401 without it, 403 with a student's token).

**7. Unit tests (~15 s)**
`cd server && npm test`: every endpoint has at least one test, including all the admin routes.

## Quick API check with curl

```bash
API=https://your-domain.com
TOKEN=$(curl -s -X POST $API/api/login -H 'Content-Type: application/json' \
  -d '{"Login":"admin","Password":"..."}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl -s $API/api/admin/stats -H "Authorization: Bearer $TOKEN"
```
