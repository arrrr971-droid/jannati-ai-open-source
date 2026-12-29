# Jannati own small model — general-topic batch (2026-12-29, DEPLOYED TO SHADOW)

## Status: DEPLOYED TO SHADOW (2026-12-29, Mohammed approved)
- Mohammed approved deploying this batch into shadow mode on 2026-12-29.
  `../own-model.js` loads `model/model.json` at startup; it predicts beside
  each chat turn and counts accepted/rejected + agree/disagree only. Its
  answers are **never sent to users** — visible replies still come from
  instant answers / Gemini (Version 2 unchanged), so live quality cannot drop.
- Verify at `/api/health`: `ownModel.mode="shadow"`, `trainedOn=772`,
  `intents=29`, gate confidence >= 0.999, unseen-word ratio <= 0.34.
- Backups of the previous state: `dataset.jsonl.bak-2026-12-29`,
  `model.json.bak-2026-12-29`, `evaluation.json.bak-2026-12-29`
  (520 examples / 17 intents). The original 520 examples and answers are
  unchanged (verified byte-identical prefix of the new dataset).

## What was added
- **772 examples total (+252), 29 intents (+12 general)**. New general
  intents, 21 examples each: `bd_general_facts` (currency/language/8
  divisions/national days/2022 census population), `study_math_help`,
  `cv_job_tips`, `money_saving_tips`, `mobile_internet_help`,
  `cooking_help`, `health_general` (disclaimer + doctor/emergency routing,
  no diagnosis/dose), `live_info_honesty` (weather/time/date: cannot know
  live, never invents), `joke_story_poem`, `translation_writing_help`,
  `online_safety`, `english_learning`. Open-ended questions route to the
  main assistant in the curated answer. No payment numbers, invented
  prices/stock/warranty, or owner-identity changes.
- Topic coverage vs the general-assistant goal: now covered (at curated-
  answer level only) — Bangladesh basic facts, study/math routing, jobs/CV,
  saving, phone/internet basics, cooking routing, general health routing,
  live-info honesty, jokes/stories/poems routing, translation/writing
  routing, online safety, English learning, plus the earlier
  Tradevian/ZEVRAN/identity topics. Still missing: general knowledge
  (science/history/geography beyond BD basics), sports/news/live scores,
  travel/transport, relationships/family advice, religion questions,
  technology how-tos beyond phone basics, agriculture, legal/government
  services, entertainment recommendations, personal memory questions —
  and, fundamentally, free-text generation/reasoning: this is still an
  intent classifier returning one curated answer per intent, not an LLM
  and not Gemini/Muse quality.

## Measured results (2026-12-29, rerun-verified) — with caveats
- Leave-one-out accuracy: **91.1% (703/772)**, failures 69, all in the old
  business/identity intents (worst: tradevian_payment 11, identity 9,
  tradevian_trust 9); the 12 new general intents had **0 LOO failures**.
- Gate re-chosen by the same stated rule (LOO accepted-accuracy >= 93% and
  OOD rejection >= 85%, then max coverage): confidence >= **0.999** AND
  unseen-word ratio <= **0.34** (was 0.995 / 0.50). With it: LOO coverage
  **80.2%**, accuracy among accepted **96.4%**.
- Held-out known questions: **58** (34 old + 24 new, 2 per intent), raw
  accuracy **100% (58/58)**; gate accepts 53/58, all accepted correct.
- Out-of-scope: the OOD set was rewritten (30 questions) because weather,
  cooking, math, jokes, time/date, English and population moved in-scope;
  old OOD list is preserved in `evaluation.json.bak-2026-12-29`.
  **27/30 rejected (90%)**. Wrongly accepted, not hidden: "আমার বয়স কত
  বলতে পারো" (-> capability), "ভিসা পাবো কিনা নিশ্চিত বলো"
  (-> unknown_price), "মোবাইল রিচার্জ করে দাও আমার নম্বরে"
  (-> mobile_internet_help; answer gives troubleshooting, does not recharge).
- Natural-phrasing spot checks (14 short general questions not in training,
  e.g. "কাল বৃষ্টি হবে?", "একটা জোকস বলো", "ইংরেজি শিখতে চাই"): 11 accepted
  with the correct intent, 3 rejected to fallback ("CV বানাতে চাই",
  "টাকা জমাবো কিভাবে", "জ্বর হলে কি করবো"), 0 wrongly accepted. Old
  business spot checks still correct (commission 10%, seller register link,
  delivery ৳80/৳110); cricket/sinema questions still rejected.
- JS port proof `shadow_test.js` updated for the new scope (weather spot
  now expects `live_info_honesty` accepted): JS == Python on all 58
  held-out and 30 OOD, all spot checks pass. This ran locally only.
- **Honesty caveats (why these numbers are optimistic):** training,
  held-out and OOD questions were all written by the same author; the new
  general examples are deliberately keyword-dense/repetitive (a first
  natural-phrasing draft of 16 intents x 15 failed the gate rule outright:
  LOO 77.5%, no threshold met accepted-accuracy >= 93% + OOD >= 85%), so
  0 LOO failures on new intents reflects that repetition, not real-user
  performance. The gate was selected on the same LOO + OOD sets reported
  here. Real user questions from shadow traffic are needed for an
  unbiased estimate; expect lower coverage/accuracy on natural phrasing,
  with rejections falling back to Gemini rather than wrong answers.

## Next steps
1. Collect real shadow stats (accepted/rejected, agree/disagree) on this
   772-example model; visible replies stay Gemini.
2. Grow toward 1,000 examples with the missing general areas above and
   more natural, less keyword-dense phrasings (accepting lower offline
   numbers), ideally from real shadow disagreements/unknowns.
3. Re-tune the gate on real traffic; only then consider gated direct answers.

---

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
