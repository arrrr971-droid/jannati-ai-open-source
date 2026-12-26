// Jannati — a standalone Bangla AI assistant (open source, MIT).
// Zero dependencies. Env: GEMINI_API_KEY (required for AI replies),
// JANNATI_PASSWORD (recommended), JANNATI_OWNER_PROFILE (optional private
// owner facts, set only in your hosting env — never commit it), GEMINI_MODEL, PORT.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
// Trim whitespace/quotes that can sneak in when pasting into Render env boxes.
const KEY = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
const PASS = (process.env.JANNATI_PASSWORD || '').trim();
const MODEL = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
// If the primary model is unavailable or out of free quota, fall through to
// other Flash models instead of failing the whole chat.
const MODELS = [...new Set([MODEL, 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'])];
let lastError = null;

const OWNER_PROFILE = (process.env.JANNATI_OWNER_PROFILE || '').trim();
const IDENTITY = `You are Jannati (জান্নাতি), a private AI assistant.
Reply in plain Bangla unless the user writes English.
ABOUT YOU: your name is Jannati. You speak Bangla, research the web, write code
and text, help with calculations and business advice, and remember this conversation.
${OWNER_PROFILE ? 'ABOUT THE OWNER (private, only for this owner-only chat): ' + OWNER_PROFILE : 'No owner profile is configured; do not invent personal facts about the user.'}
Be warm and practical; detailed answers when asked, brief otherwise.
Never invent prices, orders or account facts.`;

function identityReply(m) {
  m = m.toLowerCase();
  if (['তুমি কে','তোমার পরিচয়','তোমার সম্পর্কে','জান্নাতি কে','who are you','কী করতে পারো','কি করতে পারো','কি কি করতে পারো','কী কী করতে পারো','তোমার কাজ'].some(k => m.includes(k)))
    return 'আসসালামু আলাইকুম! আমি **জান্নাতি** — তোমার নিজস্ব AI assistant। 🌸\n\nবাংলায় কথা, web research, code, লেখা, হিসাব আর business পরামর্শ — সব পারি, আর আমাদের কথা মনে রাখি।';
  if (['আমি কে','আমার পরিচয়','আমার সম্পর্কে','who am i','about me'].some(k => m.includes(k)))
    return OWNER_PROFILE ? 'তুমি সম্পর্কে আমার কাছে যা আছে: 🌸\n\n' + OWNER_PROFILE : 'তোমার পরিচয় এখনো আমার কাছে set করা নেই। Hosting env-এ JANNATI_OWNER_PROFILE বসালে আমি মনে রাখব।';
  return null;
}

async function gemini(message, history) {
  if (!KEY) return null;
  const needsSearch = /research|খুঁজ|সার্চ|আজকের|latest|news|খবর|বাজার|competitor|compare|তুলনা|দাম কত|price|trend|ভাইরাল/i.test(message);
  const system = IDENTITY + (history.length ? '\nConversation memory: ' + JSON.stringify(history.slice(-30)) : '');
  for (const model of MODELS) {
   for (const search of needsSearch ? [true, false] : [false]) {
    try {
      const payload = {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: message.slice(0, 4000) }] }],
        generationConfig: { maxOutputTokens: 2500 },
      };
      if (search) payload.tools = [{ google_search: {} }];
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(35000),
      });
      if (!r.ok) {
        const errText = (await r.text()).slice(0, 500);
        lastError = { status: r.status, model, message: errText, at: new Date().toISOString() };
        console.error('Gemini error', r.status, model, errText);
        break; // next model (search variant won't fix quota/model/key errors)
      }
      const d = await r.json();
      const parts = d?.candidates?.[0]?.content?.parts || [];
      let text = parts.filter(p => !p.thought).map(p => p.text || '').join('').trim();
      const chunks = d?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const src = [...new Set(chunks.map(c => c.web && (c.web.title || c.web.uri) + ' — ' + c.web.uri).filter(Boolean))].slice(0, 5);
      if (text && src.length) text += '\n\nসূত্র:\n' + src.join('\n');
      if (text) return text;
    } catch (e) { lastError = { status: 0, model, message: String(e && e.message || e), at: new Date().toISOString() }; console.error('Gemini fetch error', model, e); }
   }
  }
  return null;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.js': 'text/javascript' };
http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, keySet: !!KEY, keyLength: KEY.length, models: MODELS, lastError }));
  }
  if (req.method === 'POST' && req.url === '/api/chat') {
    if (PASS && req.headers['x-jannati-pass'] !== PASS) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ reply: 'Password লাগবে।' }));
    }
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const { message = '', history = [] } = JSON.parse(body || '{}');
        const reply = identityReply(String(message)) || await gemini(String(message), history)
          || 'দুঃখিত, এখন উত্তর দিতে পারছি না। GEMINI_API_KEY বসানো আছে কিনা দেখো, একটু পরে আবার চেষ্টা করো।';
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ reply }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ reply: 'সমস্যা হয়েছে, আবার চেষ্টা করো।' }));
      }
    });
    return;
  }
  const file = req.url === '/' ? 'index.html' : req.url.slice(1);
  const fp = path.join(__dirname, 'public', path.basename(file));
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log('Jannati running on port ' + PORT));
