# Shift24 Backend (Vercel deployment)

Express API for the Shift24 meal-prep site. The app is exported from `index.ts`
and Vercel runs it as a single serverless function (Express is auto-detected, no
`vercel.json` needed).

## Deploy to Vercel

1. **Import the repo** — [vercel.com/new](https://vercel.com/new) → GitHub →
   `Muneerbakkar/shift24-food-backend`.
2. **Project settings**
   - Root Directory: `./`
   - Framework Preset: `Express` (detected automatically)
   - Build Command / Output Directory: leave empty
   - Node.js Version: `22.x` (from `package.json` → `engines`)
3. **Environment variables** (Project → Settings → Environment Variables).
   Copy the values from your local `backend/.env`:

   | Variable | Notes |
   | --- | --- |
   | `MONGODB_URI` | **required** — Atlas connection string |
   | `SESSION_SECRET` | **required** — long random string |
   | `JWT_SECRET` | required for auth tokens |
   | `NODE_ENV` | `production` |
   | `CLIENT_URL` | comma-separated frontend origins, e.g. `https://shift24.in,https://www.shift24.in,https://shift24-food-frontend.vercel.app` |
   | `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, `ADMIN_KEY` | admin bootstrap |
   | `EMAIL_SERVICE`, `EMAIL_USER`, `EMAIL_PASS` | transactional email |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | payments |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | menu image uploads |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | web push |
   | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | OTP SMS (or Fast2SMS below) |
   | `FAST2SMS_API_KEY`, `FAST2SMS_OTP_TEMPLATE_ID`, `SMS_SENDER_ID` | OTP SMS (India) |
   | `OTP_SECRET` | hashes stored OTP codes (defaults to `JWT_SECRET`) |

   Do **not** set `PORT` — Vercel manages the listener.
4. **MongoDB Atlas → Network Access** — add `0.0.0.0/0` (Vercel functions use
   dynamic egress IPs). Restricting to fixed IPs requires a Vercel static-IP
   add-on.
5. **Deploy**, then check `https://<project>.vercel.app/api/health` returns
   `{ "status": "ok", "dbConnected": true }`.
6. **Point the frontend at it** — in the frontend Vercel project set
   `VITE_API_BASE_URL=https://<project>.vercel.app/api` and redeploy. A custom
   domain such as `https://api.shift24.in/api` works too (add the domain to the
   backend project and to CORS via `CLIENT_URL`/`ALLOWED_ORIGINS`).

## How the serverless setup works

- `index.ts` always exports the Express app.
- On Vercel (`VERCEL=1`) the long-running `app.listen` server is skipped.
- A middleware connects MongoDB before the first request and reuses the
  connection across warm invocations (`config/db.ts` returns early when the
  connection is already open or opening).
- Sessions are stored in MongoDB via `connect-mongo`, so logins survive cold
  starts.
- The project compiles to **CommonJS** (`tsconfig.json` → `module: CommonJS`,
  no `"type": "module"` in `package.json`). Vercel compiles TypeScript one file
  at a time and never rewrites import paths, so an ESM build would emit
  `import './config/db'` without an extension and crash at cold start with
  `ERR_MODULE_NOT_FOUND`. CommonJS `require('./config/db')` resolves normally.
  Vercel's launcher unwraps the `export default app` → `exports.default`. Keep
  it this way unless you add `.js` extensions to every relative import.

## Serverless caveats

- **Rate limiting** is in-memory per function instance, so limits are best-effort
  under heavy concurrency. Move to Redis/Upstash if strict limits are needed.
- **Request body limit** is 4.5 MB on Vercel. Menu images are downscaled in the
  browser before upload (~150–400 KB), so this is fine.
- **Cold starts** add ~1s on the first request to a new instance.
- **Cron/scheduled work** must run as Vercel Cron Jobs hitting an API route, not
  as in-process timers.

## Troubleshooting

### `500 FUNCTION_INVOCATION_FAILED` on every route

The function crashed before handling the request. Two causes, in order of
likelihood:

1. **Module loading.** If logs show
   `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '...\config\db'`, the build
   is being emitted as ESM with extensionless relative imports. That is what
   `"type": "module"` in `package.json` causes on Vercel — do not add it back
   (see "How the serverless setup works").
2. **Configuration.** Open Project → Settings → Environment Variables and make
   sure `MONGODB_URI` and `SESSION_SECRET` exist for **Production** (and Preview,
   if used). Existing deployments do not pick up new environment variables —
   Deployments → ⋯ → Redeploy. The boot log names any missing variable, e.g.
   `[Config] Missing required environment variables: MONGODB_URI`.

Once configured, `GET /api/health` returns:

```json
{ "status": "ok", "online": true, "dbConnected": true, "configured": true }
```

If configuration is missing, the API answers with a readable
`503 SERVER_MISCONFIGURED` JSON body instead of the opaque platform error.

### `dbConnected: false` (plans/orders return 503)

The app is up but cannot reach MongoDB. While disconnected, `/api/health`
includes a `dbFailure` code:

| Code | Meaning | Fix |
| --- | --- | --- |
| `IP_NOT_ALLOWED` | Atlas network access denies Vercel's egress IPs | Atlas → Network Access → add `0.0.0.0/0` |
| `AUTH_FAILED` | Wrong database user or password | Re-copy the credentials from Atlas |
| `DNS_LOOKUP_FAILED` | Cluster host cannot be resolved | Check `MONGODB_URI` for typos |
| `INVALID_URI` | Value is not a valid `mongodb://`/`mongodb+srv://` URI | Re-paste the connection string |
| `CONNECTION_TIMEOUT` / `CONNECTION_REFUSED` | Network blocked or wrong host | Check the cluster is running and reachable |
| `UNKNOWN` | Not classified | Read the `[Database] Details:` line in the deployment logs |

