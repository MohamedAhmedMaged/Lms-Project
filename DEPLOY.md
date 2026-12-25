# EduPlatform Deployment Guide

## 1. Push Safely to GitHub
Before pushing, confirm secrets are ignored (`Server/Config/config.env` must **not** appear in `git status`):

```bash
git check-ignore -v Server/Config/config.env
git add .
git commit -m "Prepare EduPlatform for production deployment"
git remote add origin https://github.com/MohamedAhmedMaged/Lms-Project.git
git push -u origin main
```

*(Note: review `_archived/` before committing if you do not want old files pushed.)*

## 2. Deploy Backend (`Server/`) on Render
1. Go to Render -> **New -> Blueprint** and select this repository (`render.yaml` is already configured).
2. Set the secret environment variables (see `Server/.env.example`):
   - `DB_URI` (MongoDB Atlas connection string; allow `0.0.0.0/0` in Network Access)
   - `Jwt_Secret`
   - `Jwt_Refresh_Secret`
   - `CLIENT_URL` (your Vercel URL, e.g. `https://eduplatform.vercel.app`)
   - `STRIPE_SECRET_KEY` (use `sk_test_...` for demo)
   - `STRIPE_WEBHOOK_SECRET` (set after step 4)
3. Wait for deploy and verify `https://<your-render-url>/health` returns `{"status":"success",...}`.

## 3. Deploy Frontend (`client/`) on Vercel
1. Run `vercel login` once, then deploy `client/` (or import the repo in the Vercel dashboard with **Root Directory** set to `client`).
2. Add environment variable:
   - `VITE_API_URL=https://<your-render-url>/api/v1`
3. Deploy. (`client/vercel.json` already handles React Router SPA refreshes.)
4. Update `CLIENT_URL` on Render to your final Vercel URL (no trailing slash needed, comma-separated if multiple) and redeploy.

## 4. Configure Stripe Webhook
1. In Stripe Dashboard (Test mode) -> **Developers -> Webhooks -> Add endpoint**.
2. Endpoint URL: `https://<your-render-url>/api/v1/payments/webhook`
3. Events: `checkout.session.completed` (plus any refund events you use).
4. Copy the signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` on Render.
