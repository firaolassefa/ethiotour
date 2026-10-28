# 🦁 EthioTour — AI-Powered Ethiopian Tourism Platform

> Discover Ethiopia. Plan smarter. Book with confidence.

EthioTour is a full-stack smart tourism management system built for Ethiopia. It connects international and local travelers with verified hotels, tour guides, and travel services across all Ethiopian destinations — powered by AI recommendations, real-time chat, and seamless booking.

---

## 🌍 Features

### For Tourists
- 🗺️ Browse 6+ Ethiopian destinations with real photos and detailed info
- 🏨 Search & book hotels, tour packages, and transport across all Ethiopia
- 🧭 Choose and book licensed local tour guides
- 🤖 AI-powered chatbot with Ethiopian tourism knowledge
- ✨ Personalized destination recommendations
- 📅 AI itinerary planner (day-by-day trip planning)
- 🌐 Amharic ↔ English translator
- ⛅ Live weather for every destination
- ⭐ Review and rate services after your trip
- 💳 Payment via Chapa (Ethiopian payment gateway)

### For Service Providers (Hotels, Tour Operators)
- 📋 Create and manage hotel/tour/transport listings
- 🧭 Manage tour guide profiles
- 📬 Accept or reject booking requests
- 📊 Dashboard with analytics and booking trends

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
| **AI** | OpenAI GPT-3.5/4 (with smart fallback engine) |
| **Payment** | Chapa (Ethiopian payment gateway) |
| **Real-time** | Socket.io (notifications) |
| **Weather** | OpenWeatherMap API |

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL database (or Neon free tier)

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env   # Fill in your credentials
npx prisma migrate deploy
npm run prisma:seed    # Seeds demo data
npm run dev
```

### Frontend Setup
```bash
cd frontend
npm install
cp .env.local.example .env.local   # Set NEXT_PUBLIC_API_URL
npm run dev
```

Frontend runs on **http://localhost:3333** | Backend on **http://localhost:4000**

---

## 🔑 Demo Accounts

| Role | Email | Password |
|---|---|---|
| Tourist | `tourist@example.com` | `Tourist@123` |
| Provider | `provider@addistours.com` | `Provider@123` |
| Admin | `admin@tourethiopia.com` | `Admin@123` |

---

## 📁 Project Structure

```
ethiotour/
├── backend/           # Express API
│   ├── src/
│   │   ├── routes/    # API route handlers
│   │   ├── services/  # Business logic + AI services
│   │   ├── middleware/ # Auth, RBAC, validation
│   │   └── lib/       # Prisma, JWT utilities
│   └── prisma/        # Schema + migrations + seed
└── frontend/          # Next.js App Router
    └── src/
        ├── app/
        │   ├── (tourist)/   # Tourist pages
        │   ├── (provider)/  # Provider pages
        │   ├── (admin)/     # Admin pages
        │   └── (auth)/      # Login/Register
        └── lib/             # API client, auth context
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

*Built at Debre Berhan University, Ethiopia 🇪🇹*
