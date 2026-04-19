# IGDTUW Smart Attendance System

A full-stack prototype with strict `@igdtuw.ac.in` domain login, automatic role detection, batch-wise attendance sessions, and real-time attendance updates.

## Tech Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: PostgreSQL
- Real-time: Socket.IO

## Core Features Implemented

- Strict email domain authentication (`@igdtuw.ac.in` only)
- No public signup flow
- Role auto-detection:
  - If user exists in `teachers` table -> teacher
  - Else -> student
- Teacher dashboard:
  - Create batch with unique batch code
  - Start attendance session per batch
  - Live attendance count updates in real-time
  - End active attendance session
- Student dashboard:
  - Join batch via batch code
  - Real-time button enable/disable based on session state
  - One-click attendance marking (single submission only)
  - Attendance history with timestamps
- Backend validation:
  - Membership check before marking attendance
  - Prevent duplicate submissions per session
  - Block marks after session end

## Relational Tables

- `users`
- `teachers`
- `students`
- `batches`
- `batch_members`
- `attendance_sessions`
- `attendance_records`

## Dummy Test Users

Both users use password: `password123`

- `teacher1@igdtuw.ac.in` (teacher)
- `student1@igdtuw.ac.in` (student)

## Setup Instructions

### 1) Start PostgreSQL

Option A (Docker):

```bash
docker compose up -d
```

Option B (local PostgreSQL):

Create a DB named `igdtuw_attendance` and update backend `.env` accordingly.
If you are using Docker setup from this repo, the DB is exposed on host port `5433`.

### 2) Initialize DB schema + seed

```bash
psql -U postgres -d igdtuw_attendance -f server/db/schema.sql
psql -U postgres -d igdtuw_attendance -f server/db/seed.sql
```

### 3) Configure backend environment

```bash
cd server
copy .env.example .env
```

Edit `.env` if needed.

### 4) Install dependencies

Backend:

```bash
cd server
npm install
```

Frontend:

```bash
cd ../client
npm install
```

### 5) Run development servers

Backend:

```bash
cd server
npm run dev
```

Frontend:

```bash
cd client
npm run dev
```

Open frontend at `http://localhost:5173`.

## API Summary

### Auth

- `POST /api/auth/login`

### Teacher

- `GET /api/teacher/batches`
- `POST /api/teacher/batches`
- `POST /api/teacher/batches/:batchId/sessions/start`
- `POST /api/teacher/sessions/:sessionId/end`

### Student

- `POST /api/student/join-batch`
- `GET /api/student/batches`
- `POST /api/student/sessions/:sessionId/mark`
- `GET /api/student/attendance-records`

## Real-Time Events

- `attendance:session-status`
  - Fired when a teacher starts/ends attendance
  - Updates student button enabled/disabled state instantly
- `attendance:count-updated`
  - Fired when a student marks attendance
  - Updates teacher live count instantly

## Notes

- This is a prototype and uses JWT + bcrypt hashed passwords for demo users.
- You can add more users in DB and map them to `teachers` or `students` to test role inference.
