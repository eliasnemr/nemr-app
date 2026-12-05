// POST /api/contact — emails the contact-form message via Resend.
//
// Env (set in Vercel):
//   RESEND_API_KEY  provided by the Resend integration
//   CONTACT_TO      where messages go            (default: hello@nemr.app)
//   CONTACT_FROM    verified sender              (default: Resend's shared test sender,
//                                                 which only delivers to the Resend account owner)

const TO = process.env.CONTACT_TO || 'hello@nemr.app';
const FROM = process.env.CONTACT_FROM || 'nemr.app <onboarding@resend.dev>';

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s) => s.replace(/[\r\n]+/g, ' ').trim();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, { ok: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return reply(res, 400, { ok: false, error: 'Invalid request' });

  // Bots fill the hidden "website" field or submit instantly. Pretend success, send nothing.
  const elapsed = Date.now() - Number(body.t || 0);
  if (body.website || !(elapsed > 1500)) return reply(res, 200, { ok: true });

  const name = oneLine(String(body.name || ''));
  const email = oneLine(String(body.email || ''));
  const message = String(body.message || '').trim();

  if (!name || name.length > 100) return reply(res, 400, { ok: false, error: 'Please enter your name.' });
  if (!EMAIL.test(email) || email.length > 200) return reply(res, 400, { ok: false, error: 'Please enter a valid email address.' });
  if (message.length < 10 || message.length > 4000) return reply(res, 400, { ok: false, error: 'Please write a message (10–4000 characters).' });

  if (!process.env.RESEND_API_KEY) {
    console.error('contact: RESEND_API_KEY is not set');
    return reply(res, 500, { ok: false, error: 'Email is not configured yet.' });
  }

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: email,
        subject: `New message from ${name} via nemr.app`,
        text: `From: ${name} <${email}>\n\n${message}\n`,
        html: `<p><strong>${esc(name)}</strong> &lt;${esc(email)}&gt; wrote via nemr.app:</p><p style="white-space:pre-wrap">${esc(message)}</p>`,
      }),
    });
    if (!r.ok) {
      console.error('contact: Resend responded', r.status, await r.text());
      return reply(res, 502, { ok: false, error: 'Could not send your message. Please try again.' });
    }
    return reply(res, 200, { ok: true });
  } catch (err) {
    console.error('contact: send failed', err);
    return reply(res, 502, { ok: false, error: 'Could not send your message. Please try again.' });
  }
};
