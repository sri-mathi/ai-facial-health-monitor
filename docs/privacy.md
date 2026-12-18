# Privacy & Safety

- **Local Processing:** Webcam video frames and MediaPipe landmark detection run locally inside the user's browser.
- **No Raw Video Storage:** Raw webcam video and facial recognition identity embeddings are never uploaded or stored.
- **Explicit Consent & RLS:** Users can manage `webcam_consent` and `data_storage_consent` on `/profile`, and delete saved sessions at any time on `/history`. Supabase Row Level Security (`auth.uid() = user_id`) enforces strict per-user data isolation.
- **Non-Diagnostic Disclaimer:** AI Facial Health Monitor is an experimental research prototype and is not a certified medical device.

