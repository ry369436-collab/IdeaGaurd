# IdeaGuard (MongoDB Atlas + Express + React + Capacitor Android)

**IdeaGuard** is an academic project idea submission platform that prevents duplicate or copied proposals using real-time semantic similarity checking, role-based review queues, and privacy-preserving conflict cards—now powered by a standalone **Node.js + Express + Mongoose (MongoDB Atlas)** backend and packaged for **Android** with **Capacitor**.

## Project Structure

```
.
├── backend/                     # Standalone Node.js + Express + Mongoose API
│   ├── server.js                # Express app, CORS (Web + Capacitor), MongoDB connection
│   ├── .env.example             # MONGODB_URI, JWT_SECRET, EMBEDDING_API_KEY, Vector Search flags
│   ├── models/
│   │   ├── User.js              # User schema (PROFESSOR | CR | STUDENT)
│   │   ├── Form.js              # Course submission form schema & customFields
│   │   └── Submission.js        # Submission schema (embedding: [Number], score, match, status)
│   ├── middleware/auth.js       # JWT auth & strict PROFESSOR/CR/STUDENT RBAC middleware
│   ├── lib/similarity.js        # Gemini text-embedding-004 + Atlas $vectorSearch + local cosine fallback
│   ├── routes/
│   │   ├── auth.js              # /api/auth/register, /login, /me
│   │   ├── forms.js             # /api/forms, /code/:shareCode, /:id, /:id/submissions
│   │   ├── submissions.js       # /api/submissions/check, /mine, /, /:id, /:id/review
│   │   └── demo.js              # /api/demo/compare, /api/demo/seed
│   └── scripts/seed.js          # Seeds 1 Professor, 1 CR, 2 Students, 1 form, 3 submissions (1 conflict)
├── src/                         # React + TypeScript + Tailwind CSS UI
│   ├── lib/api.ts               # Uses API_URL / VITE_API_URL from .env + JWT Bearer token
│   ├── context/AuthContext.tsx  # JWT auth state backed by /api/auth/*
│   ├── components/              # Navbar, SimilarityGauge, StatusBadge, ComparisonModal, AuthPromptModal
│   └── pages/                   # LandingPage, DashboardPage, FormBuilderPage, SubmitIdeaPage, ReviewQueuePage
├── capacitor.config.ts          # Capacitor config (appId: edu.ideaguard.app)
├── android/                     # Generated Capacitor Android project
├── .env.example                 # Frontend API_URL / VITE_API_URL template
└── package.json                 # Frontend + Capacitor scripts
```

---

## 1. Run the MongoDB Atlas Backend

1. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Edit `backend/.env` and set:
   - `MONGODB_URI` — your MongoDB Atlas connection string (`mongodb+srv://...`) or local MongoDB URL (`mongodb://127.0.0.1:27017/ideaguard`).
   - `JWT_SECRET` — a long random string for signing JWT tokens.
   - *(Optional)* `EMBEDDING_API_KEY` (or `GEMINI_API_KEY`) — enables Gemini `text-embedding-004` embeddings. Without it, IdeaGuard automatically uses its built-in local TF-IDF + concept cosine similarity fallback.
   - *(Optional)* `USE_ATLAS_VECTOR_SEARCH=true` — enables MongoDB Atlas `$vectorSearch` (falls back gracefully to local cosine math if no index exists yet).

3. **(Optional) Atlas Vector Search Index JSON:**
   In MongoDB Atlas → **Atlas Search** → **Create Search Index** → **JSON Editor** on the `submissions` collection (`submission_embedding_index`):
   ```json
   {
     "fields": [
       {
         "type": "vector",
         "path": "embedding",
         "numDimensions": 768,
         "similarity": "cosine"
       },
       {
         "type": "filter",
         "path": "formId"
       }
     ]
   }
   ```
   *(Use `"numDimensions": 256` if indexing local fallback embeddings without a Gemini key.)*

4. **Seed sample accounts, form, and flagged conflict:**
   ```bash
   npm run seed
   ```
   Seeded test accounts (password: `Password123!`):
   - **Professor:** `professor@campus.edu`
   - **Class Rep (CR):** `cr@campus.edu`
   - **Students:** `ananya@campus.edu`, `kabir@campus.edu`
   - **Active Form Share Code:** `CS401-IG` (3 submissions, including 1 flagged conflict ≥ 70%)

5. **Start the backend server:**
   ```bash
   npm run dev    # watch mode
   # or
   npm start
   ```
   Health check: `http://localhost:8080/api/health`

---

## 2. Run the Frontend (Web)

From the repository root:
```bash
npm install
cp .env.example .env
npm run dev
```
Set `VITE_API_URL=http://localhost:8080` in `.env` (or leave it empty in local web dev to use the Vite proxy).

---

## 3. Sync Capacitor & Build the Android APK

### Choose the right `VITE_API_URL` in root `.env` BEFORE building for Android:
- **Android Emulator:** `VITE_API_URL=http://10.0.2.2:8080` (maps to your host machine's `localhost:8080`)
- **Physical Android Phone (same Wi-Fi):** `VITE_API_URL=http://<YOUR_LAN_IP>:8080`
- **Deployed Backend:** `VITE_API_URL=https://your-backend-domain.com`

### Build & Sync Capacitor
```bash
# 1. Build the React web bundle into dist/
npm run build

# 2. Initialize Android platform (already added; only needed once on fresh clones)
# npx cap add android

# 3. Sync web assets & Capacitor config into android/
npx cap sync android
```

### Generate the `.apk`
**Option A — Command Line (Debug APK):**
```bash
cd android
./gradlew assembleDebug
```
The generated APK will be at:
```
android/app/build/outputs/apk/debug/app-debug.apk
```
*(Shortcut from the root folder: `npm run apk:debug`)*

**Option B — Android Studio:**
```bash
npx cap open android
```
Then click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

> **Production HTTPS note:** `capacitor.config.ts` and `android/app/src/main/AndroidManifest.xml` allow HTTP cleartext traffic so local emulator/LAN backend testing works out of the box. Disable `cleartext` / `usesCleartextTraffic` before shipping a production APK pointing to an HTTPS backend.

---

## Key Backend Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register as `PROFESSOR`, `CR`, or `STUDENT` |
| `POST` | `/api/auth/login` | Public | Sign in and receive JWT |
| `GET` | `/api/auth/me` | Auth | Fetch current user profile |
| `GET` | `/api/forms` | Auth | List forms created by or assigned to caller |
| `GET` | `/api/forms/code/:shareCode` | Public | Fetch student-safe form metadata by share code |
| `POST` | `/api/forms` | `PROFESSOR` / `CR` | Create a submission form |
| `PUT` | `/api/forms/:id` | Manager | Edit form (threshold/privacy locked to `PROFESSOR`) |
| `GET` | `/api/forms/:id/submissions` | Manager | Review queue (`studentEmail` stripped for CRs) |
| `POST` | `/api/submissions/check` | Auth | Semantic similarity check (Atlas Vector Search or local cosine fallback) |
| `POST` | `/api/submissions` | Auth | Submit or revise idea (re-checks similarity server-side) |
| `GET` | `/api/submissions/mine` | Auth | Current student's submissions |
| `POST` | `/api/submissions/:id/review` | **`PROFESSOR` only** | Approve or reject flagged ideas (`403` for CR/Student) |
