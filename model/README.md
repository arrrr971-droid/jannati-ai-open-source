# Jannati own small model — Step 4: shadow test (2026-12-28)

## Shadow mode (live, does not answer users)
- Node port in `../own-model.js`, same Naive Bayes + gate as below.
  On every chat turn it predicts beside the real reply and counts
  accepted/rejected and agree/disagree (key-fact check) in `/api/health`
  under `ownModel.stats`. Its answer is **never sent**; the visible reply
  still comes from instant answers / Gemini, so live quality cannot drop.
  Stats are in-memory (reset on restart); no user question text is stored.
  Disable with `JANNATI_OWN_MODEL_SHADOW=0`.
- Offline proof `shadow_test.js`: JS predictions match the Python records
  on all 34 held-out and 30 out-of-scope questions; held-out accepted
  33/34 all correct, OOD rejected 27/30. Spot checks: owner/commission/
  delivery accepted with the right answers, weather/cricket rejected.
- Next after shadow data: grow dataset from real disagreements/unknowns
  toward 1,000, re-tune the gate on real traffic, only then let gated
  intents answer directly.

# Step 3 (2026-12-27)

## Honest scope
- Tiny own model prototype, trained from scratch in pure Python on our own
  curated Bengali dataset (`dataset.jsonl`, **520 examples, 17 intents**,
  expanded 180 -> 384 -> 520 with hand-written phrasings, no duplicates).
- Method: multinomial Naive Bayes over word + character (3,4)-gram features,
  alpha=0.1. It classifies a question into a known intent and returns that
  intent's curated answer. It does **not** generate free text.
- **Confidence gate (new in step 3):** a question is answered by the own
  model only if NB posterior confidence >= **0.995** AND at most **50%** of
  its words are unseen in training. Below the gate the answer is
  "এটা আমার জানা নেই — অনুমান করে বলবো না।" and the question is appended to
  `unknown_log.jsonl` for later dataset growth.
- It is **not** a large language model: no reasoning on new topics, no web
  research, not Gemini quality.
- Live site https://jannati-ec0s.onrender.com still answers with Gemini
  (Version 2 unchanged). Prototype **not deployed live** — next is a shadow
  test beside Gemini, where the own model only handles gated intents.
- No money spent, no outside model/data, no secrets in dataset.

## Measured results (2026-12-27, step 3, rerun-verified)
- Leave-one-out accuracy: **87.5% (455/520)**, up from 83.3% (320/384) in
  step 2 and 75% (135/180) in step 1. Failures (65) listed in
  `evaluation.json`, not hidden.
- Gate chosen by a stated rule (LOO accepted-accuracy >= 93% and
  out-of-scope rejection >= 85%, then maximum coverage), swept over
  confidence x unseen-word thresholds; full sweep in `evaluation.json`.
- With the gate: LOO coverage **84.8%**, accuracy among accepted **93.0%**
  (the rest fall back to "জানা নেই" instead of a possibly wrong answer).
- Out-of-scope test (30 hand-written questions the model should not answer:
  weather, cricket, cooking, jokes...): **27/30 rejected (90%)** and logged
  to `unknown_log.jsonl`. Wrongly accepted, not hidden: "ঢাকা থেকে চট্টগ্রাম
  কত দূর", "বাংলাদেশের জনসংখ্যা কত", "আমাকে একটা জোকস বলো".
- Held-out known questions (34, never trained on, 2 per intent): raw
  accuracy **100% (34/34)**; gate accepts 33/34, all accepted correct.
- Spot checks: owner -> Mohammed Arafat; commission -> 10%; delivery
  outside Dhaka -> ৳110 auto; weather and cricket -> "জানা নেই" (rejected).
- Tuning honesty: the gate threshold was selected on the same LOO +
  out-of-scope sets reported here, and held-out questions were written by
  the same author as the training data, so these numbers are optimistic.
  Real user questions (from `unknown_log.jsonl` once shadow-tested) are
  needed for an unbiased estimate.

## Files
- `build_prototype.py` — dataset + training + gate + evaluation, rerunnable
- `dataset.jsonl` — 520 curated examples
- `model.json` — trained Naive Bayes counts/vocabulary + gate thresholds
- `evaluation.json` — LOO results, failures, gate sweep, held-out, OOD
- `unknown_log.jsonl` — rejected questions logged by the gate (proof run)

## Next steps
1. Shadow-test beside Gemini on the live site: own model answers only
   gate-accepted intents, everything else goes to Gemini; log disagreements.
2. Grow dataset from real logged unknown questions toward 1,000 examples.
3. Re-tune the gate on real traffic, not only hand-written tests.
4. Only then consider a small neural/local model, measured on the same sets.
