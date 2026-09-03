# Whack-a-Mole 3D

A fun, interactive 3D-style Whack-a-Mole game built with React, Vite, Tailwind CSS, and Motion.

## Run locally

**Prerequisites:** Node.js 18+

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

This project is configured for one-click Vercel deployment. No environment variables or backend setup required.

### Option 1: Vercel Dashboard (recommended)

1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. Go to [vercel.com/new](https://vercel.com/new).
3. Import your repository.
4. Vercel auto-detects Vite — keep the defaults:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Click **Deploy**.

### Option 2: Vercel CLI

```bash
npm install -g vercel
vercel
```

Follow the prompts to link the project and deploy. Use `vercel --prod` for a production deployment.

### Option 3: Drag and drop (quick test)

1. Run `npm run build` locally.
2. Go to [vercel.com/new](https://vercel.com/new) and choose **Deploy without Git**.
3. Drag the `dist` folder onto the upload area.

For ongoing updates, use Option 1 or 2 so Vercel rebuilds from source on each push.
