# GravityVerse — GitHub Pages (Frontend) + Render (Backend) Deployment Guide

This application is configured for a split production deployment:
- **Frontend (Static SPA):** Deployed automatically to **GitHub Pages** via `.github/workflows/deploy.yml`.
- **Backend (Express API):** Deployed to **Render** in `API_ONLY=true` mode via `render.yaml`.

---

## Step 1: Deploy the Backend on Render

### Option A — One-Click Blueprint (`render.yaml`)
1. Push this repository to GitHub.
2. Open [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
3. Select your GitHub repository. Render will automatically read `render.yaml` and create the `gravityverse-backend` Web Service.
4. Fill in the prompted environment variables (see table below) and click **Apply**.

### Option B — Manual Render Web Service
Create a new **Web Service** connected to your GitHub repo with:
- **Runtime:** `Node`
- **Build Command:** `npm ci --include=dev && npm run build:backend`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`

### Required Render Environment Variables
| Variable | Value / Notes |
| --- | --- |
| `NODE_ENV` | `production` |
| `API_ONLY` | `true` |
| `FRONTEND_URL` | Your GitHub Pages origin, e.g. `https://<your-username>.github.io` or `https://gravityverse.in` |
| `ALLOWED_ORIGINS` | Comma-separated extra origins, e.g. `https://gravityverse.in,https://www.gravityverse.in` |
| `GEMINI_API_KEY` | Your Gemini API key (kept strictly on the server) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Minified JSON (or base64 JSON) from **Firebase Console → Project Settings → Service Accounts → Generate new private key** |
| `ADMIN_EMAIL` | Your admin email (e.g. `satyamanikantareddysathi@gmail.com`) |
| `CRON_SECRET` | Random secret string (auto-generated if using `render.yaml`) |
| `VITE_GA_MEASUREMENT_ID` | *(Optional)* GA4 Measurement ID (`G-XXXXXXXXXX`) served dynamically via `/api/config/analytics` |
| `OPENROUTER_API_KEY` | *(Optional)* Secondary AI models fallback |
| `TAVILY_API_KEY` | *(Optional)* Live web search grounding |
| `RESEND_API_KEY` | *(Optional)* Contact form & verification emails |
| `SUPPORT_EMAIL` | *(Optional)* Contact form destination email |

Once deployed, copy your live Render URL (for example: `https://gravityverse-backend.onrender.com`) and verify `https://gravityverse-backend.onrender.com/health` returns `{"status":"healthy","mode":"api-only",...}`.

---

## Step 2: Deploy the Frontend on GitHub Pages

1. In your GitHub repository, open **Settings → Pages**:
   - Under **Build and deployment → Source**, select **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions** and add:
   - **Secret (or Variable) `VITE_API_BASE_URL`:** Your Render backend URL, e.g. `https://gravityverse-backend.onrender.com` (no trailing `/`).
   - **Secret (or Variable) `VITE_GA_MEASUREMENT_ID`:** *(Optional)* Your GA4 ID (`G-XXXXXXXXXX`).
   - **Variable `VITE_BASE_PATH`:** *(Optional)* Only needed if overriding auto-detection (`/` is automatically used for custom domains or `<user>.github.io` repos; `/<repo-name>/` is automatically used for project pages).
3. Push to `main` (or trigger **Actions → Deploy Frontend to GitHub Pages → Run workflow**).

---

## Step 3: Authorize Your GitHub Pages Domain in Firebase

1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add:
   - `<your-username>.github.io`
   - Your custom domain (e.g. `gravityverse.in`), if configured.

---

## Step 4: Verify Frontend ↔ Backend Connection

1. Visit your GitHub Pages URL.
2. Check `/health` on your Render URL (`https://<your-render-service>.onrender.com/health`) — should return HTTP `200`.
3. Open AI Chat, SRM Events, or Speed Test on your GitHub Pages site and verify network calls target `https://<your-render-service>.onrender.com/api/...` with HTTP `200`.

> **Note on Render Free Tier:** Free Render web services spin down after 15 minutes of inactivity, so the very first API request after idle may take ~30–50 seconds while the server wakes up. You can optionally ping `/health` every 14 minutes with a free uptime monitor (such as UptimeRobot) to keep it warm.
