# ShopAssist Pro — Vercel Deployment (with Vercel Postgres)

## Project Structure
```
ip-vercel/
├── api/
│   └── db.js          ← Serverless function (uses @vercel/postgres)
├── public/
│   ├── index.html     ← Frontend
│   ├── styles.css     ← Beige Neubrutalism UI
│   └── script.js      ← Chat logic (API → /api/db)
├── vercel.json        ← Routing config
├── package.json       ← @vercel/postgres dependency
├── database.sql       ← PostgreSQL schema + sample data
└── .gitignore
```

## Deployment Steps

### 1. Push to GitHub

```bash
cd ip-vercel
git init
git add .
git commit -m "ShopAssist Pro"
git remote add origin https://github.com/YOUR_USERNAME/shopassist-pro.git
git branch -M main
git push -u origin main
```

### 2. Deploy to Vercel

1. Go to **https://vercel.com** → **Add New Project**
2. Import your GitHub repo → Click **Deploy**
3. Wait for build to finish

### 3. Create Vercel Postgres Database

1. In your Vercel project → go to **Storage** tab
2. Click **Create Database** → Choose **Postgres (Neon)** → Create
3. Vercel **automatically connects** it — no env vars to set manually!

### 4. Import Sample Data

1. In the **Storage** tab → click your database → **Query** tab
2. Copy the entire contents of `database.sql`
3. Paste into the query editor → Click **Run**
4. All tables and test data will be created!

### 5. Redeploy

After creating the database, go to **Deployments** tab → Click the **...** menu on the latest deployment → **Redeploy**

### 6. Test! 🚀

Your app is now live at `https://your-project.vercel.app`!

**Test orders:**
- `ORD-2026-001001` — john.doe@email.com (delivered)
- `ORD-2026-001003` — mike.wilson@email.com (processing — can cancel)
- `ORD-2026-001005` — raj.kumar@email.com (pending — can cancel)
