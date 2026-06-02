require('dotenv').config({ path: require('path').join(__dirname, '.env') });

require('./startup.js')();

const path         = require('path');
const express      = require('express');
const session      = require('express-session');
const { requireAuth } = require('./middleware/authMiddleware');

const submitRouter   = require('./routes/submit');
const claudeRouter   = require('./api/claude');
const requestsRouter = require('./routes/requests');
const authRouter     = require('./routes/auth');

const app  = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);

(function checkEnv() {
  const vars = {
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    SESSION_SECRET:    process.env.SESSION_SECRET,
  };
  console.log('── Env check ──────────────────────────────');
  Object.entries(vars).forEach(([key, val]) => {
    if (!val || val.startsWith('your_') || val.startsWith('change_')) {
      console.warn(`  ✗ ${key}: NOT SET or still placeholder`);
    } else {
      console.log(`  ✓ ${key}: ${val.slice(0, 5)}…`);
    }
  });
  console.log('───────────────────────────────────────────');
})();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret:            process.env.SESSION_SECRET || 'ai-docs-review-fallback-secret',
  resave:            false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    maxAge:   8 * 60 * 60 * 1000
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

app.use('/', authRouter);

app.use(requireAuth);

app.use('/', submitRouter);
app.use('/', requestsRouter);
app.use('/api', claudeRouter);

app.listen(PORT, () => {
  console.log(`AI Docs Review running at http://localhost:${PORT}`);
});
