# FITPACT

**Eat right. Get judged. Win together.**

A fitness accountability app for friend groups. Upload your meals, let your crew judge them, and pay the penalty if you slip. Track your weight, grow your streak, and dominate the leaderboard.

---

## Features

- **Meal Logging** — Upload a photo of every meal with calories, protein, carbs, fat
- **Friend Judging** — Friends approve or reject your meals
- **Penalty System** — Rejected meal = ₹50 penalty. No excuses
- **Streak System** — Log all 3 meals daily to grow your streak (like Snapchat)
- **Daily Calorie Goal** — Set a target and track progress with a live ring chart
- **Weight Tracker** — Log daily weight, see your 30-day chart
- **Community** — Create or join communities, post meals, judge strangers
- **Leaderboard** — Ranked by points, streak, or penalty debt
- **Points System** — Earn points for logging meals, judging, and maintaining streaks

### Points

| Action | Points |
|---|---|
| Log a meal with photo | +3 |
| Log all 3 meals in a day | +10 |
| Judge someone's meal | +5 |
| Log your weight | +2 |
| 7-day streak bonus | +25 |

---

## Tech Stack

- **React 19** + Vite
- **Supabase** — Auth, Postgres DB, Storage
- **React Hot Toast** — Notifications
- **date-fns** — Date utilities
- Custom CSS dark theme (no UI framework)

---

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Open **SQL Editor** and run the full `SCHEMA.sql` file
3. Go to **Settings → API** and copy your URL + anon key

### 2. Run Locally

```bash
git clone https://github.com/AnahadhBirdh/fitpact.git
cd fitpact
npm install

# Create .env
cp .env.example .env
# Fill in your Supabase URL and anon key

npm run dev
```

### 3. Deploy to Vercel

```bash
npm install -g vercel
vercel --prod
```

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables in Vercel.

---

## Mobile

Open in Chrome/Safari → Share → Add to Home Screen. Works like a native app.
