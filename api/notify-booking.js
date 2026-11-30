import { handleNotifyBooking } from '../lib/notifyHandler.js';

export default async function handler(req, res) {
  return handleNotifyBooking(req, res, process.env);
}
