// POST /api/waitlist — joins the Go (iPhone app) waiting list. The form is on nemr.app/go-remote,
// which nemr.app rewrites to the goremote project, so the page and this endpoint share an origin.
//
// Each sign-up is emailed to CONTACT_TO via Resend. If RESEND_AUDIENCE_ID is set, the address is
// also added as a contact to that Resend audience, so the launch email can go out as a broadcast.
//
// Env (set in Vercel):
//   RESEND_API_KEY      provided by the Resend integration
//   CONTACT_TO          where sign-ups are emailed     (default: hello@nemr.app)
//   CONTACT_FROM        verified sender                 (default: Resend's shared test sender)
//   RESEND_AUDIENCE_ID  optional: a Resend audience to keep the list in

const TO = process.env.CONTACT_TO || 'hello@nemr.app';
const FROM = process.env.CONTACT_FROM || 'nemr.app <onboarding@resend.dev>';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEVICES = new Set(['iphone', 'ipad', 'both', '']);

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

const resend = (path, body) => fetch(`https://api.resend.com${path}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, { ok: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return reply(res, 400, { ok: false, error: 'Invalid request' });

  // Bots fill the hidden "website" field or submit instantly. Pretend success, store nothing.
  const elapsed = Date.now() - Number(body.t || 0);
  if (body.website || !(elapsed > 1500)) return reply(res, 200, { ok: true });

  const email = String(body.email || '').replace(/[\r\n]+/g, ' ').trim().toLowerCase();
  const device = String(body.device || '').toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) return reply(res, 400, { ok: false, error: 'Please enter a valid email address.' });
  if (!DEVICES.has(device)) return reply(res, 400, { ok: false, error: 'Invalid request' });

  if (!process.env.RESEND_API_KEY) {
    console.error('waitlist: RESEND_API_KEY is not set');
    return reply(res, 500, { ok: false, error: 'The waiting list is not set up yet.' });
  }

  try {
    if (process.env.RESEND_AUDIENCE_ID) {
      const r = await resend(`/audiences/${process.env.RESEND_AUDIENCE_ID}/contacts`, { email, unsubscribed: false });
      if (!r.ok) console.error('waitlist: adding contact failed', r.status, await r.text());
    }
    const r = await resend('/emails', {
      from: FROM,
      to: [TO],
      subject: `Go waiting list: ${email}`,
      text: `${email} joined the Go waiting list${device ? ` (${device})` : ''}.\n`,
    });
    if (!r.ok) {
      console.error('waitlist: Resend responded', r.status, await r.text());
      return reply(res, 502, { ok: false, error: 'Could not add you just now. Please try again.' });
    }
    console.log('waitlist: joined', device || '-');
    return reply(res, 200, { ok: true });
  } catch (err) {
    console.error('waitlist: failed', err);
    return reply(res, 502, { ok: false, error: 'Could not add you just now. Please try again.' });
  }
};
