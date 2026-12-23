# Accuracy test

**Status: pending the real 30+ photo run.** No score is recorded here yet. Do not copy a score to slide 12 until Mustakim has labelled the photos first, added `GEMINI_API_KEY` and `GEMINI_MODEL` to `.env.local`, and run `npm run eval`.

The evaluator compares Gemini's answer with the human labels in `eval/truth.csv`, counts failures as wrong, prints counts such as `24 of 30`, lists wrong answers, and names the most common mistake. It saves the full run to `eval/results.csv`, which is local evaluation output and must not be treated as a made-up result.

When the run is complete, replace this note with:

- Date of run: pending
- Model: pending
- Water colour: pending of pending
- Foam: pending of pending
- Outlet visible: pending of pending
- Most common mistake: pending

If the prompt or model changes, run the test again and update this file with the new real result. The human labels must be made before anyone sees the AI answers.
