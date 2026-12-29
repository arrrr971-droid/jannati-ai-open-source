// Offline shadow-test proof: the Node port must reproduce the Python
// prototype's predictions on the held-out + out-of-scope sets recorded in
// evaluation.json, and behave sanely on spot checks. Run: node model/shadow_test.js
const fs = require('fs');
const path = require('path');
const { predict } = require('../own-model');

const ev = JSON.parse(fs.readFileSync(path.join(__dirname, 'evaluation.json'), 'utf8'));
let fail = 0;
function check(label, cond, extra) {
  console.log((cond ? 'PASS' : 'FAIL') + ' ' + label + (extra ? ' — ' + extra : ''));
  if (!cond) fail++;
}

// Held-out: JS intent/confidence/accepted must match Python records.
let heldMatch = 0, heldAccepted = 0, heldAcceptedCorrect = 0;
for (const h of ev.heldout) {
  const p = predict(h.question);
  if (p.intent === h.predicted && Math.abs(p.confidence - h.confidence) < 0.001 &&
      p.accepted === h.accepted) heldMatch++;
  if (p.accepted) { heldAccepted++; if (p.intent === h.intent) heldAcceptedCorrect++; }
}
check(`held-out JS==Python ${heldMatch}/${ev.heldout.length}`, heldMatch === ev.heldout.length);
check(`held-out accepted ${heldAccepted}/${ev.heldout.length}, correct ${heldAcceptedCorrect}`,
  heldAcceptedCorrect === heldAccepted);

// Out-of-scope: JS rejection must match Python records.
let oodMatch = 0, oodRejected = 0;
for (const o of ev.ood) {
  const p = predict(o.question);
  if (p.intent === o.predicted && p.accepted === o.accepted) oodMatch++;
  if (!p.accepted) oodRejected++;
}
check(`OOD JS==Python ${oodMatch}/${ev.ood.length}`, oodMatch === ev.ood.length);
check(`OOD rejected ${oodRejected}/${ev.ood.length}`, oodRejected >= 27);

// Spot checks (known answers + honest rejection).
const spots = [
  ['তোমার মালিকের নাম কি', 'owner', true],
  ['Tradevian commission কত', 'tradevian_commission', true],
  ['ঢাকার বাইরে delivery charge কত', 'tradevian_delivery', true],
  // 2026-12-29 general batch: weather is now in-scope as live-info honesty
  // (accepted, but the answer says it cannot know live weather).
  ['আজকের আবহাওয়া কেমন', 'live_info_honesty', true],
  ['ক্রিকেট খেলায় কে জিতলো', null, false],
];
for (const [q, intent, accepted] of spots) {
  const p = predict(q);
  check(`spot "${q}" -> ${p.intent} accepted=${p.accepted} conf=${p.confidence}`,
    p.accepted === accepted && (!intent || p.intent === intent), p.answer || '');
}

console.log(fail ? `\n${fail} FAILURES` : '\nALL SHADOW TESTS PASS');
process.exit(fail ? 1 : 0);
