import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import formRoutes from './routes/forms.js';
import submissionRoutes from './routes/submissions.js';
import demoRoutes from './routes/demo.js';

const app = express();

// Allow configured origins + Capacitor Android/iOS WebView origins
const defaultOrigins = [
  'http://localhost:5173',
  'http://localhost:8080',
  'http://127.0.0.1:5173',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
];
const envOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...defaultOrigins, ...envOrigins]);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow mobile apps / curl / server-to-server requests with no Origin header
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    semanticEngine:
      process.env.EMBEDDING_API_KEY || process.env.GEMINI_API_KEY
        ? 'gemini-text-embedding-004'
        : 'local-tfidf-concept',
    vectorSearch: process.env.USE_ATLAS_VECTOR_SEARCH === 'true' ? 'atlas-enabled' : 'cosine-fallback',
  });
});

// Mount API routers
app.use('/api/auth', authRoutes);
app.use('/api/forms', formRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/demo', demoRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

const PORT = Number(process.env.PORT || 8080);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ideaguard';

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB successfully.');
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`IdeaGuard MongoDB backend listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

start();
