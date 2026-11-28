import 'dotenv/config';
import express from 'express';
import { sendBookingNotification } from './lib/bookingEmail.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.RESEND_API_KEY && process.env.ADMIN_EMAIL),
  });
});

app.post('/api/notify-booking', async (req, res) => {
  try {
    const result = await sendBookingNotification(req.body);
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      ok: false,
      error: err.message || 'Failed to send booking notification.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`Parkway booking notification API listening on http://localhost:${PORT}`);
});

