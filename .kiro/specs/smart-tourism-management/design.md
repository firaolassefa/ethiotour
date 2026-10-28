# Design Document: AI-Based Smart Tour and Tourism Management System

## Overview

This document describes the technical design of a full-stack web application that connects tourists with Ethiopian destinations and service providers, powered by AI-driven recommendations, trip planning, a tourism chatbot, and sentiment analysis. The system has three distinct user roles — Tourist, Service Provider, and Administrator — each with dedicated workflows.

The platform is built on a Next.js frontend, an Express/Node.js REST API backend, and a PostgreSQL database accessed via Prisma ORM. AI capabilities are delivered through the OpenAI API. Real-time notifications use Socket.io. Maps use Leaflet with optional Google Maps integration. Weather data comes from OpenWeatherMap. PDF export uses pdfmake.

---

## Architecture

### High-Level Architecture

```mermaid
graph TD
    subgraph Client ["Client (Browser)"]
        FE["Next.js Frontend\n(React + TypeScript)"]
    end

    subgraph Backend ["Backend (Node.js / Express)"]
        API["REST API\n(/api/v1/*)"]
        WS["Socket.io Server\n(Real-time notifications)"]
        AI["AI Service Layer\n(OpenAI API wrapper)"]
        NLP["NLP Service\n(Sentiment analysis)"]
        PDF["PDF Export Service\n(pdfmake)"]
    end

    subgraph External ["External Services"]
        OAI["OpenAI API\n(GPT-4)"]
        OWM["OpenWeatherMap API"]
        MAPS["Google Maps / Leaflet"]
    end

    subgraph Data ["Data Layer"]
        PG["PostgreSQL"]
        PRISMA["Prisma ORM"]
    end

    FE -->|HTTPS REST| API
    FE -->|WebSocket| WS
    API --> PRISMA
    PRISMA --> PG
    AI --> OAI
    NLP --> OAI
    API --> AI
    API --> NLP
    API --> PDF
    API --> OWM
    FE --> MAPS
```

### Deployment Architecture

```mermaid
graph LR
    Browser --> NextFE["Next.js (Vercel / Docker)"]
    NextFE --> ExpressAPI["Express API (Docker)"]
    ExpressAPI --> PostgreSQL["PostgreSQL (Docker / RDS)"]
    ExpressAPI --> OpenAI
    ExpressAPI --> OpenWeatherMap
```

### Key Design Decisions

- **Monorepo structure** with separate `frontend/` and `backend/` packages to share TypeScript types.
- **JWT authentication** with access tokens (15 min) and refresh tokens (7 days) stored in httpOnly cookies.
- **Role-based access control (RBAC)** enforced in Express middleware for Tourist, Service Provider, and Admin routes.
- **AI operations are async**: long-running OpenAI calls return immediately with a job ID; the client polls or receives a Socket.io push when ready.
- **All AI prompts are server-side** — the OpenAI API key is never exposed to the browser.
- **Approval workflow** for service providers and listings uses a state machine (Pending → Verified/Rejected for providers; Pending → Active/Rejected for listings).

---

## Components and Interfaces

### Backend Module Structure

```
backend/
├── src/
│   ├── routes/
│   │   ├── auth.routes.ts          # Registration, login, refresh
│   │   ├── tourist.routes.ts       # Profile, bookings, itineraries
│   │   ├── destination.routes.ts   # Catalog, search, weather
│   │   ├── search.routes.ts        # Hotel, tour, transport search
│   │   ├── booking.routes.ts       # Booking CRUD for tourist & provider
│   │   ├── review.routes.ts        # Reviews and sentiment
│   │   ├── provider.routes.ts      # Provider registration & listings
│   │   ├── admin.routes.ts         # Admin console operations
│   │   ├── ai.routes.ts            # Recommendations, planner, chatbot
│   │   └── language.routes.ts      # Amharic-English translation
│   ├── services/
│   │   ├── ai/
│   │   │   ├── recommendation.service.ts
│   │   │   ├── itinerary.service.ts
│   │   │   ├── chatbot.service.ts
│   │   │   ├── sentiment.service.ts
│   │   │   └── language.service.ts
│   │   ├── booking.service.ts
│   │   ├── search.service.ts
│   │   ├── notification.service.ts
│   │   ├── pdf.service.ts
│   │   └── weather.service.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts       # JWT verification
│   │   ├── rbac.middleware.ts       # Role enforcement
│   │   └── validate.middleware.ts   # Zod request validation
│   ├── prisma/
│   │   └── schema.prisma
│   └── socket/
│       └── notification.gateway.ts
```

### Frontend Module Structure

```
frontend/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── register/
│   ├── (tourist)/
│   │   ├── dashboard/
│   │   ├── destinations/
│   │   ├── recommendations/
│   │   ├── planner/
│   │   ├── search/
│   │   ├── bookings/
│   │   ├── chatbot/
│   │   └── language/
│   ├── (provider)/
│   │   ├── dashboard/
│   │   ├── listings/
│   │   └── bookings/
│   └── (admin)/
│       ├── dashboard/
│       ├── destinations/
│       ├── providers/
│       ├── listings/
│       └── moderation/
├── components/
│   ├── ui/                    # Shared UI primitives
│   ├── map/                   # Leaflet map components
│   ├── chatbot/               # Chat UI
│   └── booking/               # Booking flow components
└── lib/
    ├── api.ts                 # Axios client + interceptors
    ├── socket.ts              # Socket.io client
    └── auth.ts                # Token management
```

### Key API Interfaces

```typescript
// Shared TypeScript types (packages/shared/types.ts)

interface Tourist {
  id: string;
  name: string;
  email: string;
  age?: number;
  preferredActivities: string[];
  budgetRange: { min: number; max: number };
  preferredTravelDates?: { from: string; to: string };
  preferredDestinations: string[];
  createdAt: string;
}

interface ServiceProvider {
  id: string;
  businessName: string;
  businessType: 'HOTEL' | 'TOUR_OPERATOR' | 'TRANSPORTATION';
  contactInfo: ContactInfo;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  createdAt: string;
}

interface Destination {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  coordinates: { lat: number; lng: number };
  images: string[];
  activities: string[];
  averageRating: number;
  emergencyContacts: EmergencyContact[];
}

interface Booking {
  id: string;
  touristId: string;
  listingId: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED';
  startDate: string;
  endDate: string;
  guestCount: number;
  createdAt: string;
}

interface Itinerary {
  id: string;
  touristId: string;
  destination: string;
  startDate: string;
  durationDays: number;
  budget: number;
  days: ItineraryDay[];
  totalEstimatedCost: number;
  savedAt?: string;
}

interface ItineraryDay {
  day: number;
  activities: string[];
  accommodation: string;
  estimatedCost: number;
  notes: string;
}

interface Review {
  id: string;
  touristId: string;
  targetId: string;
  targetType: 'DESTINATION' | 'LISTING';
  rating: number;
  text: string;
  sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  createdAt: string;
}
```

---

## Data Models

### Prisma Schema

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Users & Auth ──────────────────────────────────────────────

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  role         Role     @default(TOURIST)
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  tourist         Tourist?
  serviceProvider ServiceProvider?
  refreshTokens   RefreshToken[]
}

enum Role {
  TOURIST
  SERVICE_PROVIDER
  ADMIN
}

model RefreshToken {
  id        String   @id @default(uuid())
  userId    String
  token     String   @unique
  expiresAt DateTime
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

// ─── Tourist ───────────────────────────────────────────────────

model Tourist {
  id                   String   @id @default(uuid())
  userId               String   @unique
  name                 String
  age                  Int?
  preferredActivities  String[]
  budgetMin            Float?
  budgetMax            Float?
  preferredDateFrom    DateTime?
  preferredDateTo      DateTime?
  preferredDestinations String[]
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt

  user               User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  bookings           Booking[]
  reviews            Review[]
  itineraries        Itinerary[]
  savedDestinations  SavedDestination[]
  recommendationLogs RecommendationLog[]
}

// ─── Service Provider ──────────────────────────────────────────

model ServiceProvider {
  id           String              @id @default(uuid())
  userId       String              @unique
  businessName String
  businessType BusinessType
  contactEmail String
  contactPhone String
  address      String?
  docUrls      String[]
  status       ProviderStatus      @default(PENDING)
  createdAt    DateTime            @default(now())
  updatedAt    DateTime            @updatedAt

  user     User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  listings ServiceListing[]
}

enum BusinessType {
  HOTEL
  TOUR_OPERATOR
  TRANSPORTATION
}

enum ProviderStatus {
  PENDING
  VERIFIED
  REJECTED
}

// ─── Destination ───────────────────────────────────────────────

model Destination {
  id                String   @id @default(uuid())
  name              String
  description       String
  category          String
  region            String
  latitude          Float
  longitude         Float
  images            String[]
  activities        String[]
  emergencyContacts Json     // [{ name: string, phone: string }]
  isActive          Boolean  @default(true)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  reviews           Review[]
  savedByTourists   SavedDestination[]
  recommendations   RecommendationLog[]
}

model SavedDestination {
  id            String      @id @default(uuid())
  touristId     String
  destinationId String
  savedAt       DateTime    @default(now())

  tourist     Tourist     @relation(fields: [touristId], references: [id], onDelete: Cascade)
  destination Destination @relation(fields: [destinationId], references: [id], onDelete: Cascade)

  @@unique([touristId, destinationId])
}

// ─── Service Listings ──────────────────────────────────────────

model ServiceListing {
  id               String        @id @default(uuid())
  providerId       String
  name             String
  description      String
  category         ListingCategory
  price            Float
  destinationId    String?
  status           ListingStatus  @default(PENDING)
  availableDates   Json           // [{ date: string, capacity: number, booked: number }]
  amenities        String[]
  images           String[]
  guideInfo        Json?          // { name, experience, languages, contact } for tours
  rejectionReason  String?
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt

  provider  ServiceProvider @relation(fields: [providerId], references: [id], onDelete: Cascade)
  bookings  Booking[]
  reviews   Review[]
}

enum ListingCategory {
  ACCOMMODATION
  TOUR_PACKAGE
  TRANSPORTATION
}

enum ListingStatus {
  PENDING
  ACTIVE
  REJECTED
}

// ─── Bookings ──────────────────────────────────────────────────

model Booking {
  id              String        @id @default(uuid())
  touristId       String
  listingId       String
  status          BookingStatus @default(PENDING)
  startDate       DateTime
  endDate         DateTime
  guestCount      Int
  rejectionReason String?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  tourist Tourist        @relation(fields: [touristId], references: [id], onDelete: Cascade)
  listing ServiceListing @relation(fields: [listingId], references: [id], onDelete: Cascade)
  review  Review?
}

enum BookingStatus {
  PENDING
  CONFIRMED
  REJECTED
  CANCELLED
}

// ─── Reviews ───────────────────────────────────────────────────

model Review {
  id            String      @id @default(uuid())
  touristId     String
  bookingId     String      @unique
  listingId     String?
  destinationId String?
  rating        Int         // 1-5
  text          String
  sentiment     Sentiment?
  isVisible     Boolean     @default(true)
  createdAt     DateTime    @default(now())

  tourist     Tourist         @relation(fields: [touristId], references: [id], onDelete: Cascade)
  booking     Booking         @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  listing     ServiceListing? @relation(fields: [listingId], references: [id])
  destination Destination?    @relation(fields: [destinationId], references: [id])
}

enum Sentiment {
  POSITIVE
  NEGATIVE
  NEUTRAL
}

// ─── Itineraries ───────────────────────────────────────────────

model Itinerary {
  id                String   @id @default(uuid())
  touristId         String
  destination       String
  startDate         DateTime
  durationDays      Int
  budget            Float
  totalEstimatedCost Float
  days              Json     // ItineraryDay[]
  createdAt         DateTime @default(now())

  tourist Tourist @relation(fields: [touristId], references: [id], onDelete: Cascade)
}

// ─── AI / Recommendations ──────────────────────────────────────

model RecommendationLog {
  id            String      @id @default(uuid())
  touristId     String
  destinationId String
  dismissed     Boolean     @default(false)
  createdAt     DateTime    @default(now())

  tourist     Tourist     @relation(fields: [touristId], references: [id], onDelete: Cascade)
  destination Destination @relation(fields: [destinationId], references: [id], onDelete: Cascade)
}

// ─── Chatbot Sessions ──────────────────────────────────────────

model ChatSession {
  id        String        @id @default(uuid())
  touristId String
  messages  ChatMessage[]
  createdAt DateTime      @default(now())
}

model ChatMessage {
  id        String      @id @default(uuid())
  sessionId String
  role      ChatRole
  content   String
  createdAt DateTime    @default(now())

  session ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}

enum ChatRole {
  USER
  ASSISTANT
}

// ─── Notifications ─────────────────────────────────────────────

model Notification {
  id        String           @id @default(uuid())
  userId    String
  type      NotificationType
  message   String
  isRead    Boolean          @default(false)
  metadata  Json?
  createdAt DateTime         @default(now())
}

enum NotificationType {
  BOOKING_CREATED
  BOOKING_CONFIRMED
  BOOKING_REJECTED
  BOOKING_CANCELLED
  PROVIDER_VERIFIED
  PROVIDER_REJECTED
  LISTING_APPROVED
  LISTING_REJECTED
  REVIEW_REMOVED
  ACCOUNT_DEACTIVATED
}
```

---

## AI Component Design

### 1. Recommendation Engine (`recommendation.service.ts`)

**Approach**: Prompt engineering with GPT-4. The service builds a structured context payload from the tourist's profile and booking history and asks the model to rank and explain destination choices.

```typescript
// Prompt template (simplified)
const systemPrompt = `You are an Ethiopian tourism recommendation engine.
Given a tourist's profile and history, return a JSON array of destination recommendations.
Each item: { destinationId, reason, matchScore }.
Only recommend from the provided destination list.
Respond with valid JSON only.`;

const userPrompt = `
Tourist profile: ${JSON.stringify(profile)}
Available destinations: ${JSON.stringify(destinations)}
Booking history: ${JSON.stringify(bookingHistory)}
Dismissed destinations: ${JSON.stringify(dismissedIds)}
Return top 5 recommendations.
`;
```

**Flow**:
1. Fetch tourist profile + booking history from DB.
2. Fetch active destinations from DB.
3. Call OpenAI with structured prompt.
4. Parse JSON response, hydrate with full destination objects.
5. Persist recommendation batch to `RecommendationLog`.
6. Return to client within 5 s (enforced by 4.5 s OpenAI timeout + fallback).

### 2. Trip Itinerary Planner (`itinerary.service.ts`)

**Approach**: GPT-4 with structured JSON output. The model generates a complete day-by-day plan respecting budget constraints.

```typescript
const systemPrompt = `You are an Ethiopian travel itinerary planner.
Generate a detailed day-by-day itinerary as JSON.
Schema: { days: [{ day, activities: string[], accommodation: string, estimatedCost: number, notes: string }], totalEstimatedCost: number }
The totalEstimatedCost MUST NOT exceed the budget.
Respond with valid JSON only.`;
```

**Modification flow**: When a tourist requests a day swap, the original itinerary JSON is included in the prompt with the modification instruction. The model returns the updated itinerary and recalculated total cost.

**PDF export**: `pdf.service.ts` takes a saved `Itinerary` record and uses pdfmake to generate a formatted document with day-by-day breakdown, costs, and a cover page.

### 3. AI Tourism Chatbot (`chatbot.service.ts`)

**Approach**: Stateful conversation with GPT-4. Session messages are loaded from the DB and passed as the `messages` array to maintain context.

```typescript
const systemMessage = {
  role: 'system',
  content: `You are a helpful Ethiopian tourism assistant.
You ONLY answer questions related to: Ethiopian destinations, travel planning, bookings, local culture, food, customs, and safety.
If a question is outside tourism, politely decline and suggest a tourism topic.
When asked about a specific destination, use this catalog data: ${destinationContext}`
};
```

**Topic guardrail**: Before sending to OpenAI, a lightweight classifier checks whether the user message relates to tourism topics. Off-topic messages return a canned redirect response without consuming tokens.

### 4. Sentiment Analyzer (`sentiment.service.ts`)

**Approach**: GPT-4 with a constrained classification prompt. This is a short, deterministic call.

```typescript
const prompt = `Classify the following tourism review as POSITIVE, NEGATIVE, or NEUTRAL.
Respond with exactly one word: POSITIVE, NEGATIVE, or NEUTRAL.
Review: "${reviewText}"`;
```

**Fallback**: If the OpenAI call fails or times out, sentiment defaults to `NEUTRAL` and is flagged for async retry.

### 5. Language Assistant (`language.service.ts`)

**Approach**: GPT-4 with a strict translation prompt scoped to tourism phrases.

```typescript
const systemPrompt = `You are an Amharic-English tourism phrase translator.
Only translate tourism-related phrases: greetings, directions, food, accommodation, emergencies, travel.
If the phrase is not tourism-related or cannot be translated, respond with:
{ "error": "PHRASE_NOT_AVAILABLE", "suggestions": ["<similar phrase 1>", "<similar phrase 2>"] }
Otherwise respond with: { "translation": "<translated text>", "category": "<category>" }`;
```

---

## API Design

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register/tourist` | Register tourist |
| POST | `/api/v1/auth/register/provider` | Register service provider |
| POST | `/api/v1/auth/login` | Login (any role) |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/logout` | Revoke refresh token |

### Tourist

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/tourist/profile` | Get own profile |
| PUT | `/api/v1/tourist/profile` | Update profile |
| GET | `/api/v1/tourist/bookings` | List own bookings |
| GET | `/api/v1/tourist/itineraries` | List saved itineraries |
| GET | `/api/v1/tourist/saved-destinations` | List saved destinations |
| POST | `/api/v1/tourist/saved-destinations/:id` | Save a destination |

### Destinations

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/destinations` | Search/browse (q, category, region) |
| GET | `/api/v1/destinations/:id` | Destination details |
| GET | `/api/v1/destinations/:id/weather` | Weather for destination |
| GET | `/api/v1/destinations/:id/reviews` | Reviews for destination |

### Search

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/search/accommodations` | Search hotels |
| GET | `/api/v1/search/tours` | Search tour packages |
| GET | `/api/v1/search/transportation` | Search transport |

### Bookings

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/bookings` | Create booking (tourist) |
| DELETE | `/api/v1/bookings/:id` | Cancel booking (tourist) |
| PATCH | `/api/v1/bookings/:id/accept` | Accept booking (provider) |
| PATCH | `/api/v1/bookings/:id/reject` | Reject booking (provider) |
| GET | `/api/v1/provider/bookings` | Provider's incoming bookings |

### Reviews

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/reviews` | Submit review |
| GET | `/api/v1/reviews/listing/:id` | Reviews for a listing |

### AI Services

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/ai/recommendations` | Get destination recommendations |
| POST | `/api/v1/ai/recommendations/:id/dismiss` | Dismiss recommendation |
| POST | `/api/v1/ai/itinerary` | Generate itinerary |
| PATCH | `/api/v1/ai/itinerary/:id` | Modify itinerary day |
| POST | `/api/v1/ai/itinerary/:id/save` | Save itinerary to profile |
| GET | `/api/v1/ai/itinerary/:id/export` | Export itinerary as PDF |
| POST | `/api/v1/ai/chat` | Send chatbot message |
| GET | `/api/v1/ai/chat/:sessionId` | Get session history |

### Language

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/language/translate` | Translate phrase |

### Provider

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/provider/profile` | Get provider profile |
| POST | `/api/v1/provider/listings` | Create listing |
| PUT | `/api/v1/provider/listings/:id` | Update listing |
| GET | `/api/v1/provider/listings` | List own listings |
| GET | `/api/v1/provider/dashboard` | Dashboard stats |

### Admin

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/admin/tourists` | List all tourists |
| PATCH | `/api/v1/admin/tourists/:id/deactivate` | Deactivate tourist |
| DELETE | `/api/v1/admin/tourists/:id` | Delete tourist |
| POST | `/api/v1/admin/destinations` | Create destination |
| PUT | `/api/v1/admin/destinations/:id` | Update destination |
| DELETE | `/api/v1/admin/destinations/:id` | Delete destination |
| GET | `/api/v1/admin/providers` | List provider registrations |
| PATCH | `/api/v1/admin/providers/:id/verify` | Approve provider |
| PATCH | `/api/v1/admin/providers/:id/reject` | Reject provider |
| GET | `/api/v1/admin/listings/pending` | Pending listings |
| PATCH | `/api/v1/admin/listings/:id/approve` | Approve listing |
| PATCH | `/api/v1/admin/listings/:id/reject` | Reject listing |
| DELETE | `/api/v1/admin/reviews/:id` | Remove review |
| GET | `/api/v1/admin/stats` | Platform statistics |
| GET | `/api/v1/admin/activity-log` | Real-time activity log |
| GET | `/api/v1/admin/bookings` | Search/filter bookings |

---

## Real-Time Notifications

Socket.io is used for push notifications to all user roles. Each authenticated user joins a room keyed by their `userId` on connect.

```typescript
// Server
io.on('connection', (socket) => {
  const userId = socket.handshake.auth.userId;
  socket.join(`user:${userId}`);
});

// Emitting from a service
notificationService.send(userId, {
  type: 'BOOKING_CONFIRMED',
  message: 'Your booking has been confirmed.',
  metadata: { bookingId }
});

// Which calls:
io.to(`user:${userId}`).emit('notification', payload);
```

Notifications are also persisted to the `Notification` table so users can view them after reconnecting.

---

## Error Handling

### HTTP Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email address already in use.",
    "details": {}
  }
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Request body/params failed validation |
| `DUPLICATE_EMAIL` | 409 | Email already registered |
| `UNAUTHORIZED` | 401 | Missing or invalid JWT |
| `FORBIDDEN` | 403 | Insufficient role permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `BOOKING_UNAVAILABLE` | 409 | No capacity for selected dates |
| `DUPLICATE_REVIEW` | 409 | Tourist already reviewed this booking |
| `AI_TIMEOUT` | 503 | OpenAI call exceeded timeout |
| `PHRASE_NOT_AVAILABLE` | 200 | Translation not available (in body) |

### AI Error Handling Strategy

- All OpenAI calls have a 4.5 s timeout.
- On timeout, return a graceful error response with the appropriate error code.
- Sentiment classification failures default to `NEUTRAL` and are retried asynchronously via a DB-flagged retry queue.
- Chatbot and itinerary planner errors surface a user-friendly message prompting the tourist to try again.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Registration uniqueness invariant

*For any* email address already associated with a registered account, a subsequent registration attempt using that same email SHALL be rejected, and the total number of accounts with that email SHALL remain exactly one.

**Validates: Requirements 1.2, 1.3**

---

### Property 2: Profile update round-trip

*For any* authenticated tourist and any valid set of updatable profile fields (name, age, preferred activities, budget range, travel dates, preferred destinations), submitting an update SHALL cause the subsequently fetched profile to reflect exactly those new values.

**Validates: Requirements 1.4, 1.5**

---

### Property 3: Destination data round-trip

*For any* destination record created or updated by an administrator with valid required fields (name, description, category, region, GPS coordinates, images, activities), fetching that destination from the catalog SHALL return all those fields with values equal to what was stored.

**Validates: Requirements 2.1, 14.2, 14.3**

---

### Property 4: Search result set membership

*For any* search query against the accommodations, tours, or transportation catalog (including keyword, category, region, destination, date, and budget filters), every item in the returned result set SHALL have status ACTIVE, SHALL belong to the correct listing category, and SHALL satisfy all applied filter criteria.

**Validates: Requirements 2.2, 5.1, 5.2, 5.3, 7.1**

---

### Property 5: Destination detail completeness

*For any* destination in the catalog, fetching its detail page SHALL return a non-null value for each of: description, images, activities, average rating, reviews list, and emergencyContacts (non-empty array).

**Validates: Requirements 2.3, 2.5**

---

### Property 6: Recommendation set validity and explanation presence

*For any* tourist profile (including profiles with no booking history), requesting recommendations SHALL return a non-empty list where every recommended destination exists in the active destination catalog and every recommendation item includes a non-empty explanation string. Furthermore, any destination previously dismissed by that tourist SHALL NOT appear in subsequent recommendation results.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

---

### Property 7: Itinerary structure and budget invariant

*For any* valid itinerary generation request (destination, start date, duration in days D, budget B, interests), the generated itinerary SHALL contain exactly D day entries, each with non-empty activities, a non-empty accommodation string, and a non-negative estimatedCost; and the totalEstimatedCost SHALL be less than or equal to B.

**Validates: Requirements 4.1, 4.2**

---

### Property 8: Itinerary modification preserves structure

*For any* existing itinerary with D days and any valid day-modification request, the modified itinerary SHALL still contain exactly D day entries and the totalEstimatedCost SHALL equal the arithmetic sum of all daily estimatedCost values.

**Validates: Requirements 4.4**

---

### Property 9: Itinerary save and PDF export round-trip

*For any* generated itinerary that is saved by a tourist, (a) fetching that tourist's saved itineraries SHALL include the saved itinerary with matching fields, and (b) calling the PDF export endpoint for that itinerary SHALL return a response with Content-Type `application/pdf` and a non-empty body.

**Validates: Requirements 4.5, 4.6**

---

### Property 10: Booking lifecycle state machine

*For any* booking in state S, the following transitions SHALL hold:
- (S = PENDING, action = provider-accept) → S′ = CONFIRMED; available capacity for the booked dates decreases by guestCount; tourist receives notification.
- (S = PENDING, action = provider-reject with reason) → S′ = REJECTED; capacity is unchanged; tourist receives notification containing the rejection reason.
- (S = CONFIRMED, action = tourist-cancel before service date) → S′ = CANCELLED; provider receives notification.
- (S = any, action = book when capacity = 0) → booking is rejected with BOOKING_UNAVAILABLE error; no booking record is created.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.6, 12.1, 12.2, 12.3**

---

### Property 11: Review submission authorization and uniqueness

*For any* tourist and booking, (a) a review submission SHALL succeed only when the booking has status CONFIRMED or completed, and (b) a second review submission for the same bookingId SHALL always be rejected with a descriptive error regardless of the review content.

**Validates: Requirements 10.1, 10.5**

---

### Property 12: Sentiment classification completeness

*For any* submitted review text, the stored review record SHALL have a sentiment field whose value is exactly one of POSITIVE, NEGATIVE, or NEUTRAL (never null after processing).

**Validates: Requirements 10.2**

---

### Property 13: Rating aggregation correctness

*For any* destination or service listing with N submitted reviews having star ratings r₁…rN, the average rating value returned by the catalog/listing detail endpoint SHALL equal ∑rᵢ / N (rounded to 2 decimal places), and all N reviews SHALL appear in the reviews list with non-null sentiment labels.

**Validates: Requirements 10.3, 13.2**

---

### Property 14: Admin removal makes content invisible

*For any* review or service listing removed by an administrator, subsequent public API calls to the relevant destination detail, listing detail, or search endpoints SHALL NOT include that removed content in the response. The submitting user SHALL receive a notification.

**Validates: Requirements 10.4, 16.4**

---

### Property 15: Service provider approval state machine

*For any* service provider registration in state S, the following transitions SHALL hold:
- (S = PENDING, action = admin-approve) → S′ = VERIFIED; provider receives notification; provider gains access to listing management endpoints.
- (S = PENDING, action = admin-reject with reason) → S′ = REJECTED; provider receives notification containing the rejection reason; provider cannot access listing management endpoints.

**Validates: Requirements 11.2, 15.2, 15.3**

---

### Property 16: Listing approval state machine

*For any* service listing in state S, the following transitions SHALL hold:
- (S = PENDING, action = admin-approve) → S′ = ACTIVE; listing appears in tourist search results.
- (S = PENDING or ACTIVE, action = admin-reject with reason) → S′ = REJECTED; listing does not appear in tourist search results; provider receives notification with rejection reason.
- (S = ACTIVE, action = provider-update any field) → S′ = PENDING; listing is removed from tourist search results pending re-review.

**Validates: Requirements 11.3, 11.4, 15.5, 15.6**

---

### Property 17: Listing availability and capacity persistence

*For any* service listing created or updated with a specific set of available dates and capacity values, fetching that listing SHALL return availableDates whose capacity values match the stored values. Tour package listings with guideInfo SHALL return all guide fields (name, experience, languages, contact) as non-null.

**Validates: Requirements 11.5, 11.6**

---

### Property 18: Dashboard statistics accuracy

*For any* system state with known counts of tourists, verified providers, active listings, and bookings in each status, the admin statistics endpoint and provider dashboard statistics endpoint SHALL return counts that exactly match the corresponding database counts.

**Validates: Requirements 13.1, 13.3, 16.1**

---

### Property 19: Destination deletion removes from catalog

*For any* destination that is deleted by an administrator, subsequent searches and detail requests in the Destination_Catalog SHALL return no results for that destination.

**Validates: Requirements 14.4**

---

### Property 20: Chatbot off-topic deflection

*For any* user message that does not relate to tourism topics (destinations, travel planning, bookings, culture, local customs, food, safety), the chatbot response SHALL include a message stating its tourism specialization and SHALL include at least one suggested tourism topic. The response SHALL NOT engage substantively with the off-topic content.

**Validates: Requirements 8.2, 8.4**

---

### Property 21: Language translation round-trip coverage

*For any* phrase from the supported tourism categories (greetings, directions, food and dining, accommodation, emergencies, common travel phrases) submitted in either English or Amharic, the Language Assistant SHALL return a non-empty translation in the opposite language. For any phrase that cannot be translated, the response SHALL include error code PHRASE_NOT_AVAILABLE and a non-empty suggestions array.

**Validates: Requirements 9.1, 9.2, 9.5**

---

### Property 22: Admin booking filter correctness

*For any* combination of admin booking filters (status, date range, tourist ID, provider ID), every booking returned by the admin search endpoint SHALL satisfy all applied filter criteria simultaneously, and no booking that fails any criterion SHALL appear in the results.

**Validates: Requirements 16.5**

---

## Testing Strategy

### Dual Testing Approach

Unit and property tests cover business logic in isolation; integration tests verify wiring between the API, database, and external services.

### Property-Based Testing

The project uses **fast-check** (TypeScript) for property-based testing on both the backend service layer and frontend utility functions. Each property test runs a minimum of 100 iterations.

Tag format for all property tests:
```
// Feature: smart-tourism-management, Property N: <property_text>
```

Property tests are co-located with their service files under `__tests__/properties/`. They mock the OpenAI API, external weather API, and Socket.io to keep tests fast and deterministic.

**Properties to implement as PBT tests** (from the Correctness Properties section above):

| Property | Test file | Key arbitraries |
|----------|-----------|-----------------|
| P1 Registration uniqueness | `auth.property.test.ts` | `fc.emailAddress()` |
| P2 Profile update round-trip | `tourist.property.test.ts` | `fc.record({name, age, activities, ...})` |
| P3 Destination data round-trip | `destination.property.test.ts` | `fc.record({name, description, ...})` |
| P4 Search result set membership | `search.property.test.ts` | `fc.record({query, filters, listings})` |
| P5 Destination detail completeness | `destination.property.test.ts` | `fc.record({destination})` |
| P6 Recommendation validity | `recommendation.property.test.ts` | `fc.record({profile, destinations, dismissed})` |
| P7 Itinerary structure + budget | `itinerary.property.test.ts` | `fc.record({destination, duration, budget})` |
| P8 Itinerary modification | `itinerary.property.test.ts` | `fc.record({itinerary, dayIndex, modification})` |
| P9 Itinerary save + PDF export | `itinerary.property.test.ts` | `fc.record({itinerary})` |
| P10 Booking state machine | `booking.property.test.ts` | `fc.record({booking, action, capacity})` |
| P11 Review authorization + uniqueness | `review.property.test.ts` | `fc.record({booking, reviewText})` |
| P12 Sentiment completeness | `sentiment.property.test.ts` | `fc.string()` |
| P13 Rating aggregation | `review.property.test.ts` | `fc.array(fc.integer({min:1,max:5}))` |
| P14 Admin removal visibility | `moderation.property.test.ts` | `fc.record({content, contentType})` |
| P15 Provider state machine | `provider.property.test.ts` | `fc.record({provider, action, reason})` |
| P16 Listing state machine | `listing.property.test.ts` | `fc.record({listing, action, reason})` |
| P17 Listing availability | `listing.property.test.ts` | `fc.record({availableDates, guideInfo})` |
| P18 Stats accuracy | `dashboard.property.test.ts` | `fc.record({bookings, providers, listings})` |
| P19 Destination delete | `destination.property.test.ts` | `fc.record({destination})` |
| P20 Chatbot off-topic | `chatbot.property.test.ts` | `fc.string()` (non-tourism inputs) |
| P21 Translation coverage | `language.property.test.ts` | `fc.constantFrom(...supportedPhrases)` |
| P22 Admin filter correctness | `admin.property.test.ts` | `fc.record({filters, bookings})` |

### Unit Tests

Unit tests cover:
- Input validation schemas (Zod) — one test per required field per endpoint
- JWT generation and verification
- PDF generation structure (pdfmake document definition shape)
- Notification message formatting
- Error response shape conformance

### Integration Tests

Integration tests use a test PostgreSQL instance (Docker) and mock external APIs:

| Test | What it verifies |
|------|------------------|
| Destination weather display | OpenWeatherMap response surfaces correctly |
| Chatbot destination context | Response references catalog facts for known destinations |
| Real-time notification delivery | Socket.io notification received by client on booking state change |
| Activity log events | New registration/booking/listing events appear in admin log |

### End-to-End (E2E) Tests

Playwright E2E tests cover the three primary user flows:
1. Tourist registration → destination search → booking creation
2. Service provider registration → listing creation → booking acceptance
3. Administrator destination creation → provider verification → listing approval

### Test Configuration

```typescript
// jest.config.ts
export default {
  projects: [
    { displayName: 'unit', testMatch: ['**/__tests__/unit/**/*.test.ts'] },
    { displayName: 'property', testMatch: ['**/__tests__/properties/**/*.test.ts'] },
    { displayName: 'integration', testMatch: ['**/__tests__/integration/**/*.test.ts'] },
  ]
};

// Property test configuration
import fc from 'fast-check';
fc.configureGlobal({ numRuns: 100, verbose: true });
```
