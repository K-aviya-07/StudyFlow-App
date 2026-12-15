StudyFlow — React, TypeScript, Firebase Authentication and Firestore, PWA.

Implemented foundation: account registration/login/logout/password reset, UID-scoped Firestore records, syllabus topics, learning logs, study timetable, revisions, exams, checklist completion, responsive dashboard and basic analytics.

One-time publisher setup: create one shared Firebase project, enable Email/Password Authentication and Cloud Firestore, set VITE_FIREBASE_* environment variables from .env.example, and publish firestore.rules. Students do not create Firebase projects. Never expose service-account/Admin credentials in frontend code.

Local: npm install; copy .env.example to .env.local and fill web config; npm run dev. Build: npm run typecheck && npm run build.

Deploy dist/ to HTTPS hosting and configure the same environment variables. GitHub source is not a hosted browser URL.

Outstanding: PDF extraction/OCR, units and syllabus hierarchy, exam-topic mapping, revision rescheduling/history, notifications (especially background push), optimized scheduling, automated tests, live deployment, Android APK. Cloud login/sync requires publisher-owned shared Firebase configuration; this repository does not yet contain that configuration.