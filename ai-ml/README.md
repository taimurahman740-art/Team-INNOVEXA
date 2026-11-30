# AI/ML
Issue classification, duplicate-ticket detection, hazard assessment, severity scoring, and ML priority prediction.

All models live in `backend/app/`. Every AI result is a suggestion that staff review.

| Feature | Status | Code |
|---|---|---|
| Text classification (Naive Bayes) | In use | `services.py` |
| Multimodal image + text classification, photo-only reports | In use | `image_recognition.py`, `services.choose_category` |
| Hazard detection and severity (zero-shot CLIP) | In use, confirmed by staff | `image_recognition.py` |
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

## Calibrating photo analysis on real campus photos

The thresholds in `image_recognition.py` were set by judgement, not measured. To measure and tune them:

1. Take 10–20 photos on campus: a few of each common problem (leaks, broken lights, damaged furniture, air conditioners, computers), a few with a visible hazard (exposed wiring, water on the floor, cracks, broken glass), and two or three unclear or unrelated photos.
2. Put them in one folder with a `labels.csv`:
   ```
   file,category,hazard
   ceiling_leak_library.jpg,Plumbing,water_pooling
   broken_socket_eng.jpg,Electrical,exposed_wiring
   blurry_hallway.jpg,Other,none
   ```
3. From `backend/`, run `HF_TOKEN=... python scripts/calibrate_photos.py path/to/folder`.
4. Read `calibration_report.md` in the folder. Set the three recommended values as environment variables on the Render API service: `IMAGE_CATEGORY_MIN_SCORE`, `IMAGE_CATEGORY_MIN_MARGIN` and `IMAGE_HAZARD_MIN_SCORE`.

The script replays the app's own decision rules over a grid of thresholds (`app/calibration.py`, tested in `tests/test_calibration.py`). It recommends the most accurate category settings that still answer for at least 60% of photos, taking the stricter settings when several tie, and the hazard threshold with the best F1. Raw scores are cached in `scores.json`, so re-running costs no model calls. Nothing is written to the database. Report the results with the photo count: with 10–20 photos they are rough estimates.
