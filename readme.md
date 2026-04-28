# 📡 Content Broadcasting System

A backend system for educational content distribution — teachers upload subject-based content, principals approve it, and students access it via a public broadcasting API with rotation scheduling.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | JWT + bcryptjs |
| Caching | Redis (ioredis) |
| File Upload | Multer (local disk) |
| Rate Limiting | express-rate-limit |
| API Docs | Swagger UI (swagger-jsdoc) |
| Logging | Winston + Morgan |

---

## ⚡ Quick Start

### 🐳 Option A — Docker (Recommended, zero config)

```bash
git clone <your-repo-url>
cd gruppac
docker-compose up --build
```

That's it. Docker will spin up PostgreSQL, Redis, run migrations, seed users, and start the API — all in one command.

Server: `http://localhost:3000`
Swagger: `http://localhost:3000/api/docs`

---

### 🖥 Option B — Local Setup

#### Prerequisites

- Node.js >= 18
- PostgreSQL running locally (or connection URL)
- Redis running locally (optional — app works without it)

#### 1. Clone and install

```bash
git clone <your-repo-url>
cd gruppac
npm install
```

#### 2. Environment setup

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_broadcasting_db"
JWT_SECRET="your-super-secret-key-change-this"
JWT_EXPIRES_IN="24h"
PORT=3000
NODE_ENV=development

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

UPLOAD_PATH=./storage/files
MAX_FILE_SIZE=10485760
BASE_URL=http://localhost:3000
```

#### 3. Database setup

```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed initial users
npm run prisma:seed
```

#### 4. Start the server

```bash
# Development (with auto-restart)
npm run dev

# Production
npm start
```

Server starts at: `http://localhost:3000`

---

## 🌐 API Endpoints

### 📖 Swagger Docs
```
GET /api/docs
```

### ❤️ Health Check
```
GET /health
```

---

### 🔐 Auth Module

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| POST | `/api/auth/register` | ❌ | — | Register teacher or principal |
| POST | `/api/auth/login` | ❌ | — | Login, returns JWT |
| GET | `/api/auth/profile` | ✅ | Any | Get current user profile |

#### Register Example
```json
POST /api/auth/register
{
  "name": "John Doe",
  "email": "teacher1@school.com",
  "password": "teacher@123",
  "role": "TEACHER"
}
```

#### Login Example
```json
POST /api/auth/login
{
  "email": "teacher1@school.com",
  "password": "teacher@123"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": "...", "name": "...", "role": "TEACHER" }
  }
}
```

---

### 📄 Content Module

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| POST | `/api/content/upload` | ✅ | TEACHER | Upload content (multipart/form-data) |
| GET | `/api/content/my` | ✅ | TEACHER | View own content (paginated) |
| PATCH | `/api/content/:id/schedule` | ✅ | TEACHER | Update schedule |
| DELETE | `/api/content/:id` | ✅ | TEACHER | Delete pending content |
| GET | `/api/content/all` | ✅ | PRINCIPAL | View all content (paginated) |
| PATCH | `/api/content/:id/review` | ✅ | PRINCIPAL | Approve or reject |
| GET | `/api/content/live/:teacherId` | ❌ | Public | Students: get live content |

#### Upload Content (multipart/form-data)
```
POST /api/content/upload
Authorization: Bearer <teacher-token>
Content-Type: multipart/form-data

Fields:
  title       (required)  - e.g., "Chapter 5 Algebra"
  subject     (required)  - e.g., "maths"
  file        (required)  - JPG/PNG/GIF, max 10MB
  description (optional)
  startTime   (optional)  - ISO 8601, e.g., "2025-01-01T09:00:00.000Z"
  endTime     (optional)  - ISO 8601, e.g., "2025-01-01T17:00:00.000Z"
  duration    (optional)  - rotation duration in minutes (default: 5)
```

#### Review Content (Principal)
```json
PATCH /api/content/:id/review
Authorization: Bearer <principal-token>

// Approve:
{ "action": "approve" }

// Reject:
{ "action": "reject", "rejectionReason": "Not relevant to curriculum." }
```

#### Live Content (Public — for Students)
```
GET /api/content/live/<teacherId>
GET /api/content/live/<teacherId>?subject=maths
```

Response when active:
```json
{
  "success": true,
  "data": {
    "teacher": { "id": "...", "name": "Teacher One" },
    "activeContent": {
      "id": "...",
      "title": "Chapter 5 Algebra",
      "subject": "maths",
      "fileUrl": "http://localhost:3000/uploads/abc.png",
      "fileType": "image/png"
    },
    "timeRemainingSeconds": 183
  }
}
```

Response when no content:
```json
{
  "success": true,
  "data": {
    "teacher": { ... },
    "activeContent": null,
    "message": "No content available"
  }
}
```

---

### 📊 Analytics Module

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/api/analytics` | ✅ | Any | Subject-wise analytics |
| GET | `/api/analytics/summary` | ✅ | Any | Content count by status |

```
GET /api/analytics?days=7
GET /api/analytics?days=30&teacherId=<uuid>   (Principal only)
```

---

## 🔑 Seeded Users

After running `npm run prisma:seed`:

| Role | Email | Password |
|---|---|---|
| Principal | principal@school.com | principal@123 |
| Teacher 1 | teacher1@school.com | teacher@123 |
| Teacher 2 | teacher2@school.com | teacher@123 |

---

## ⏱ Scheduling Logic

The system uses a **time-based rotation** algorithm:

1. Content must be APPROVED and have both `startTime` and `endTime` set
2. Only content within the current time window is considered active
3. Content items are sorted by `rotationOrder`
4. A virtual cycle is formed: total duration = sum of all item durations
5. `elapsed = now - earliestStartTime`, then `position = elapsed % cycle`
6. Walk through items to find which one owns the current position
7. Rotation loops infinitely within the time window

Example:
```
Maths | Teacher 1
├── Content A (5 min) → active 0:00–4:59
├── Content B (5 min) → active 5:00–9:59
└── Content C (5 min) → active 10:00–14:59 → loops back to A
```

---

## 📁 Folder Structure

```
src/
├── app.js
├── server.js
├── config/         → prisma, redis, swagger
├── controllers/    → auth, content, analytics
├── routes/         → auth, content, analytics
├── services/       → auth, content, analytics
├── middlewares/    → auth, upload, rateLimiter, validation
├── models/         → constants, sanitisers, shape helpers (user, content, schedule)
└── utils/          → logger, response, scheduler
prisma/
├── schema.prisma
└── seed.js
storage/
└── files/          → local uploaded files
Dockerfile
docker-compose.yml
architecture-notes.txt
postman_collection.json
```

---

## 🔒 Security

- JWT-based authentication with 24h expiry
- Password hashing with bcrypt (10 rounds)
- Role-based access control (PRINCIPAL / TEACHER)
- Rate limiting on all endpoints
- Helmet.js for secure HTTP headers
- File type + size validation on uploads
- No sensitive data exposed in API responses

---

## ✅ Bonus Features Implemented

- [x] Redis Caching — `/content/live` cached for 30 seconds, auto-invalidated on changes
- [x] Rate Limiting — auth (10/15min), public API (60/min), general (100/min)
- [x] Subject-wise Analytics — view counts, daily trends, teacher breakdown
- [x] Pagination & Filters — all list endpoints support `page`, `limit`, `status`, `subject`, `teacherId`

---

## 📬 API Documentation

Interactive Swagger UI: `http://localhost:3000/api/docs`

Postman Collection: See `postman_collection.json` in the repo root.

---

## 🧠 Assumptions

- Subjects are free-form strings (not an enum) to allow flexibility
- A teacher can have multiple content items per subject — they rotate in order
- Content without `startTime`/`endTime` is never shown live (teacher controls this)
- Redis is optional — the app degrades gracefully if Redis is unavailable
- File storage is local by default; S3 can be plugged in by swapping multer storage engine
