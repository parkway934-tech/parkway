import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { handleNotifyBooking, MAX_BODY_BYTES } from './lib/notifyHandler.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://challenges.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
        connectSrc: ["'self'", 'https://challenges.cloudflare.com'],
        frameSrc: ['https://challenges.cloudflare.com'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

app.use(express.json({ limit: MAX_BODY_BYTES }));

// Handle malformed JSON or oversized body from express.json safely
app.use((err, _req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ ok: false, error: 'Request body exceeds 16 KB limit.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ ok: false, error: 'Malformed JSON payload.' });
  }
  return next(err);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.all('/api/notify-booking', async (req, res) => {
  return handleNotifyBooking(req, res, process.env);
});

app.listen(PORT, () => {
  console.log(`Parkway booking notification API listening on http://localhost:${PORT}`);
});
