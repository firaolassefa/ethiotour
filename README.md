# 🦁 EthioTour — AI-Powered Ethiopian Tourism Platform

> Discover Ethiopia. Plan smarter. Book with confidence.

EthioTour is a full-stack smart tourism management system built for Ethiopia. It connects international and local travelers with verified hotels, tour guides, and travel services across all Ethiopian destinations — powered by AI recommendations, real-time chat, and seamless booking.

---

## 🌍 Features

### For Tourists
- 🗺️ Browse 6+ Ethiopian destinations with real photos and detailed info
- 🏨 Search & book hotels by room type (Normal / VIP / Suite / Family)
- 🎒 Book tour packages with group size and price breakdown
- 🧭 Choose and book licensed local tour guides
- 🤖 AI-powered chatbot (Google Gemini — free)
- ✨ Personalized destination recommendations
- 📅 AI itinerary planner (day-by-day trip planning)
- 🌐 Amharic ↔ English translator (any word or sentence)
- 🔊 Amharic text-to-speech pronunciation
- ⛅ Live weather for every destination
- ⭐ Review and rate services after your trip
- 💳 Mock payment (Telebirr / CBE Birr / Awash / Card) with receipt

### For Service Providers (Hotels, Tour Operators)
- 📋 Create and manage hotel/tour/transport listings
- 🧭 Manage tour guide profiles
- 📬 Accept or reject booking requests
- � See payment status (PAID badge) on confirmed bookings
- �📊 Dashboard with analytics and booking trends

### For Admins
- ✅ Approve or reject service provider registrations
- 📋 Moderate all listings before they go live
- 🗺️ Add and manage destinations across Ethiopia
- 👤 Manage tourist accounts
- ⭐ Review moderation

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 14, TypeScript, Tailwind CSS |
| **Backend** | Node.js, Express, TypeScript |
| **Database** | PostgreSQL (Neon) + Prisma ORM |
| **Auth** | JWT (access + refresh token rotation) |
| **AI Chatbot** | Google Gemini free API |
| **Translation** | Google Translate free (browser-side) |
| **Payment** | Mock payment (Telebirr/CBE Birr/Awash/Card) |
| **Real-time** | Socket.io (notifications) |
| **Weather** | OpenWeatherMap API |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js 18+** — [download here](https://nodejs.org)
- **Git** — [download here](https://git-scm.com)
- **PostgreSQL database** — free cloud option: [Neon](https://neon.tech)
- **Google Gemini API key** — free, no credit card: [Google AI Studio](https://aistudio.google.com/apikey)

---

### Step 1 — Clone the project

```bash
git clone https://github.com/firaolassefa/ethiotour.git
cd ethiotour
```

---

### Step 2 — Set up the Backend

```bash
cd backend
npm install
```

Create the environment file:

```bash
# Copy and fill in your values
cp .env.example .env
```

Open `backend/.env` and fill in:

```env
# ─── Database (required) ──────────────────────────────────────
# Get a free PostgreSQL database at https://neon.tech
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
DIRECT_URL=postgresql://user:password@host/dbname?sslmode=require

# ─── JWT Secrets (required) ───────────────────────────────────
# Use any long random string (min 32 characters)
JWT_ACCESS_SECRET=your_long_random_secret_at_least_32_characters
JWT_REFRESH_SECRET=your_other_long_random_secret_32_characters

# ─── Google Gemini AI (free, optional) ────────────────────────
# Get free key at https://aistudio.google.com/apikey
# Without this key, the chatbot uses the built-in knowledge base
GEMINI_API_KEY=your_gemini_api_key_here

# ─── OpenAI (optional — Gemini is used instead) ───────────────
OPENAI_API_KEY=

# ─── Weather (optional) ───────────────────────────────────────
# Get free key at https://openweathermap.org/api
OPENWEATHER_API_KEY=your_openweather_key_here

# ─── Server ───────────────────────────────────────────────────
PORT=4000
NODE_ENV=development
```

Push the database schema and seed demo data:

```bash
npx prisma db push
npm run prisma:seed
```

Start the backend:

```bash
npm run dev
```

Backend runs on **http://localhost:4000**

---

### Step 3 — Set up the Frontend

Open a new terminal:

```bash
cd frontend
npm install
```

Create the environment file:

```bash
cp .env.local.example .env.local
```

Open `frontend/.env.local` — it should contain:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Start the frontend:

```bash
npm run dev
```

Frontend runs on **http://localhost:3333**

---

### Step 4 — Open in your browser

Go to **http://localhost:3333** and log in with one of the demo accounts below.

---

## 🔑 Demo Accounts

| Role | Email | Password |
|---|---|---|
| Tourist | `tourist@example.com` | `Tourist@123` |
| Provider | `provider@addistours.com` | `Provider@123` |
| Admin | `admin@tourethiopia.com` | `Admin@123` |

---

## 🏨 How Booking Works

### Full flow:
```
1. Tourist browses destinations → picks a hotel/tour/guide → books
2. Provider receives the booking → accepts or rejects it
3. Tourist pays (Telebirr / CBE Birr / Awash / Card)
4. Receipt generated with Transaction ID
5. Tourist leaves a review after their trip
```

### Hotel room types (Sheraton Addis example):
| Room | Price/night |
|------|-------------|
| Normal Room | ETB 10,260 |
| VIP Room | ETB 15,960 |
| Suite | ETB 27,360 |
| Family Room | ETB 18,240 |

---

## 📁 Project Structure

```
ethiotour/
├── backend/                  # Express API (Node.js + TypeScript)
│   ├── src/
│   │   ├── routes/           # API route handlers
│   │   ├── services/         # Business logic + AI services
│   │   │   └── ai/           # Gemini chatbot, translation, itinerary
│   │   ├── middleware/        # Auth, RBAC, validation
│   │   └── lib/              # Prisma, JWT utilities
│   └── prisma/               # Schema + seed data
│
└── frontend/                 # Next.js 14 App Router
    └── src/
        ├── app/
        │   ├── (tourist)/    # Tourist pages
        │   ├── (provider)/   # Provider pages
        │   ├── (admin)/      # Admin pages
        │   └── (auth)/       # Login / Register
        └── lib/              # API client, auth context
```

---

## 🌟 Ethiopian Destinations

| Destination | Category |
|---|---|
| Addis Ababa | City & Culture |
| Lalibela | Cultural & Historical |
| Axum | Cultural & Historical |
| Simien Mountains | Nature & Wildlife |
| Danakil Depression | Adventure & Geology |
| Omo Valley | Cultural & Tribal |

---

## ❓ Common Issues

**Backend won't start?**
- Make sure `DATABASE_URL` in `.env` is correct
- Run `npx prisma db push` to create the database tables

**Frontend shows "API not reachable"?**
- Make sure the backend is running on port 4000
- Check that `NEXT_PUBLIC_API_URL=http://localhost:4000` in `frontend/.env.local`

**Chatbot not responding?**
- Without a Gemini key, it uses the built-in knowledge base — this is normal
- Add a free Gemini key from [aistudio.google.com](https://aistudio.google.com/apikey) for full AI responses

**Payment not working?**
- The project uses a mock payment system — no real money, no Chapa account needed
- Just select a method and click Pay — a receipt will be generated

---

*Built at Debre Berhan University, Ethiopia 🇪🇹*
