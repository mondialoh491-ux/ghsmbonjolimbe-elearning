# GHS Mbonjo Limbe CS Platform — Render Deployment Guide
## Teacher: Mr Ngwana Joshua

---

## FOLDER STRUCTURE TO UPLOAD TO GITHUB

```
your-repo/
├── server.js          ← Backend server (Node.js)
├── package.json       ← Dependencies
├── data/
│   └── sessions.json  ← Auto-created; stores all student data
└── public/
    ├── index.html     ← Landing page (renamed from part1)
    ├── part2_platform.html
    ├── part3_quiz.html
    ├── part4_structured.html
    ├── part5_mockpapers.html
    ├── part6_setup.html
    └── part7_hihs2024.html
```

---

## DEPLOY TO RENDER (Web Service — NOT Static Site)

1. Push this whole folder to GitHub (public repo)
2. Go to dashboard.render.com → New + → **Web Service**
3. Connect your GitHub repo
4. Fill in:
   - Name: `ghs-mbonjo-cs`
   - Environment: **Node**
   - Build Command: `npm install`
   - Start Command: `node server.js`
   - Instance Type: Free
5. Click **Create Web Service**
6. Wait ~2 min → your URL: `https://ghs-mbonjo-cs.onrender.com`

---

## ADMIN ACCESS

- Open your site URL
- Click Form 5 → Enter Platform
- CIN: **ADMIN2026**
- Go to Admin Dashboard in sidebar

## WHAT ADMIN SEES

- Every student login with: Name, CIN, Time, Duration, Device (Phone/Computer), Browser, OS, Location (Google Maps link)
- All quiz scores per student
- Student summary (total logins, time spent, quiz average)
- Export everything as CSV
- Teacher name shown: Mr Ngwana Joshua

