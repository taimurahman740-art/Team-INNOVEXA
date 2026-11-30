# AI/ML
Issue classification, duplicate-ticket detection, hazard assessment, severity scoring, and ML priority prediction.

All models live in `backend/app/`. Every AI result is a suggestion that staff review.

| Feature | Status | Code |
|---|---|---|
| Text classification (Naive Bayes) | In use | `services.py` |
| Multimodal image + text classification, photo-only reports | In use | `image_recognition.py`, `services.choose_category` |
| Hazard detection and severity (zero-shot vision-language model) | In use, confirmed by staff | `image_recognition.py` |
| Priority prediction (Random Forest) | In use; learns from resolution history and staff-confirmed priorities | `priority_model.py`, `history.py` |
| Duplicate-ticket detection | In use, flags for staff review | `duplicates.py` |

## Priority prediction (feature 5)

**Model:** scikit-learn `RandomForestClassifier` with 200 trees, maximum depth 5, minimum leaf size 2, balanced class weights and `random_state=42`. It is trained when the API starts.

**Training data:** the 44 labelled rows in `backend/data/tongmyong_sample_issues.csv`: 14 paraphrased public Tongmyong board posts and 30 synthetic rows. Labels: 25 Medium, 11 High, 8 Low. Every High example is synthetic.

**Features**
- Category (one-hot, 8 categories).
- Safety risk score from 0 to 10, from keyword triage plus any photo hazard.
- Affected-area traffic from 0 to 2, derived from location words. Entrances, corridors, cafeterias, stairs and the library are high; classrooms, labs and restrooms are medium; dorm rooms and offices are low.
- Service-disruption cue in the text, such as "not working" or "no water".
- Historical resolution time: the median hours that similar reports took from submission to Resolved, read from the real status history (`app/history.py`). It uses the same building and category first, then the same category, then all reports, and counts a group only with at least 3 resolved reports. While the database has no such group, this input is left out, so the model is exactly the evaluated baseline below.

**Learning from real reports:** in the staff detail panel, staff confirm or correct each report's priority. The decision is stored with who made it, when, the previous priority and the model's prediction (`ai_analysis.priority.confirmed`); `PATCH /issues/{id}/priority`. When the model is retrained (at API startup, or by an administrator with **Retrain model** on the Analytics page, `POST /issues/priority-model/retrain`), it trains on the 44 sample rows plus every staff-confirmed report, and adds the resolution-time input when history exists. Retraining only reads the database. `GET /issues/priority-model` shows what the current model was trained on.

**Safety floor:** a report with a risk score of 5 or more is always High. A priority chosen by the reporter is kept unless the safety floor applies. The stored `ai_analysis.priority` records the model prediction, the keyword-rule priority, the final priority and the factors used.

**Evaluation** (`python -m app.evaluate_priority`): stratified 4-fold cross-validation repeated 10 times. The model and the keyword rules are scored on exactly the same held-out folds, and both include the safety floor.

| Method | Accuracy | Macro F1 | High reports missed (of 110 held out) |
|---|---|---|---|
| Random Forest + safety floor | 0.670 | 0.633 | 40 |
| Keyword rules + safety floor | 0.636 | 0.603 | 60 |

The model's most common error is predicting Low for a Medium report.

**Limitation:** these figures come from a tiny, mostly synthetic dataset written by the team. They show that the pipeline works and that the model is at least as good as the rules on this data. They are **not** real-world accuracy. Before claiming performance, collect human-labelled Neon reports, keep a held-out test set, retrain, and re-run the evaluation.

**Fallback:** if scikit-learn is missing or training fails, the API uses the keyword rules and records `method: "rules"`.

## Duplicate-ticket detection (feature 7)

**When:** every new report is compared with open reports (Submitted or In Progress) in the same department or the same building, using the 50 most recent. The check never blocks, rejects, merges or closes a report. Matches are stored in `ai_analysis.duplicates`, and staff confirm or dismiss them with `PATCH /issues/{id}/duplicate-review`.

**Text similarity:** TF-IDF vectors of title + description (unigrams and bigrams, English stop words removed, sublinear term frequency), compared with cosine similarity. The vocabulary is fitted on the sample dataset plus the reports being compared.

**Image similarity:** a 320-value feature vector per photo, compared with cosine similarity. It joins a mean-centred 16×16 greyscale layout with a 4×4×4 RGB colour histogram. It recognises the same scene photographed again. It is **not** a learned embedding, so two different photos of the same *kind* of problem will not match.

**Decision:** a report is flagged when its text similarity is at least 0.25, or its photo similarity is at least 0.60, or the combined score (0.6 × text + 0.4 × photo) is at least 0.35 in the same building. At most three matches are kept. The thresholds can be changed with `DUPLICATE_TEXT_THRESHOLD`, `DUPLICATE_IMAGE_THRESHOLD` and `DUPLICATE_COMBINED_THRESHOLD`.

**Calibration** (`tests/test_duplicates.py`, hand-made, small):

| Pair type | Score |
|---|---|
| 4 reworded duplicates (text) | 0.27–0.52 |
| 4 different problems, same department (text) | 0.00–0.04 |
| Same scene photographed again: shifted, brighter, cropped | 0.71 |
| Different scene | 0.17 |

**Limitation:** these checks are hand-made examples, not real campus data. Check the thresholds on real reports and photos, and count false flags from the staff reviews (`review.decision`), before claiming performance.

## Photo analysis (features 1 and 6)

**Model:** a vision-language model used zero-shot (no training on campus photos), tried in this order:

1. Google Gemini, if `GEMINI_API_KEY` is set (a free key from Google AI Studio works): `gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-3.1-flash-lite`, then `gemini-3.5-flash`. Override with `GEMINI_MODELS` (comma-separated). Google closes older models to new accounts; if the log shows a 404 "no longer available", update this list to the model Google names in the message. On the free tier Google may use the requests to improve its products, so do not send private photos.
2. Hugging Face Inference Providers, if `HF_TOKEN` is set: `google/gemma-4-26B-A4B-it`, then `Qwen/Qwen3-VL-8B-Instruct`. Override with `HF_VISION_MODELS`. These use the account's Inference Providers credits; a free account gets only a small monthly amount, and once it is used up every request fails with HTTP 402.

Photos are resized to at most 1024 px before sending. If every model fails, the API log line "Image recognition failed" lists each model's reason (keys redacted).

**Why not CLIP any more:** the app first used CLIP (`openai/clip-vit-large-patch14`). Hugging Face stopped hosting CLIP and every other zero-shot image-classification model on its inference providers, so every photo request failed with "Image recognition is temporarily unavailable". The CLIP code is kept and can be switched back on with `IMAGE_ANALYSIS_BACKEND=clip` if a self-hosted CLIP endpoint is available.

**How it works:** the prompt lists the fixed categories and 22 hazards. Natural: fire or smoke (including wildfire), flooding, earthquake damage, landslide/rockfall/sinkhole, storm or wind damage, snow or ice. Man-made: gas or chemical hazard, exposed wiring, sparking or burnt electrical equipment, water near electrical equipment, collapsed ceiling/wall/floor, blocked emergency exit, missing or damaged fire safety equipment, structural crack, object that could fall, unguarded hole or construction hazard, needles or biohazard waste, vehicle accident, water pooling, broken glass, trip or fall hazard, mould or damp. The model may list up to three visible hazards; the most dangerous one adds risk points and sets the suggested severity (High for 5 points, otherwise Medium), and the others are recorded for staff. Fire, flooding, earthquake damage, landslide, gas or chemical, and collapse are marked as emergencies: the reporter is told to call 119 or campus security first. Written descriptions are checked against matching keyword rules in `services.assess_safety_risk`. The model must reply in JSON with one category, a match level (`strong`, `possible` or `unclear`), up to two alternatives, at most one visible hazard, and a short description of what it sees. Labels outside the lists are ignored. `unclear`, `Other` or an invalid answer asks the reporter for a description instead of guessing, unless a hazard is visible, in which case the report is routed by the hazard.

**Numbers:** the model gives a match level, not a probability. For combining photo and text, `strong` counts as 0.8, `possible` as 0.55 and alternatives as 0.15 and 0.1. These are fixed design weights, not measured accuracy, and the app never shows them as percentages.

## Measuring photo analysis on real campus photos

1. Take 10–20 photos on campus: a few of each common problem (leaks, broken lights, damaged furniture, air conditioners, computers), a few with a visible hazard, and two or three unclear or unrelated photos.
2. Put them in one folder with a `labels.csv`:
   ```
   file,category,hazard
   ceiling_leak_library.jpg,Plumbing,water_pooling
   broken_socket_eng.jpg,Electrical,exposed_wiring
   blurry_hallway.jpg,Other,none
   ```
3. From `backend/`, run `HF_TOKEN=... python scripts/evaluate_photos.py path/to/folder`.
4. Read `photo_evaluation.md` in the folder: how many photos got an answer, how many categories were right, and hazards found, falsely flagged or missed. Report the results with the photo count; with 10–20 photos they are rough estimates.

`scripts/calibrate_photos.py` is the older threshold-tuning tool for the CLIP backend only.
