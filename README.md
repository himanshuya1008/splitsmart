# ⚡ SplitSmart — Smart Expense Splitter (v2)

Full-stack app with **Login/Register, Friend IDs, Smart Settlements**.

## 🚀 Quick Start

```bash
# Terminal 1 — Backend
cd backend
npm install
node server.js        # → http://localhost:5000

# Terminal 2 — Frontend
cd frontend
npm install
npm start             # → http://localhost:3000
```

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🔐 Auth | Register / Login / Logout with sessions |
| 🪪 Friend ID | Every user gets a unique `#SS1234` ID |
| 🤝 Friends | Add friends via Friend ID code |
| 👥 Groups | Create groups, add friends, pick emoji |
| 💸 Expenses | Equal or custom splits, categories |
| ⚡ Settle | Min-cash-flow algorithm for optimal payments |
| 📊 Dashboard | Stats: total spent, recent activity |

## 🏗️ Tech Stack
- **Backend:** Node.js · Express · SQLite (better-sqlite3) · UUID
- **Frontend:** React 18 · Axios · Google Fonts (Bricolage Grotesque)
- **Auth:** Token-based sessions (stored in SQLite)
- **Database:** SQLite — zero config, file-based

## 💬 Interview Line
> "I built a full-stack expense splitter with token-based auth, a unique friend-ID system, and a greedy min-cash-flow algorithm that minimizes settlement transactions."
