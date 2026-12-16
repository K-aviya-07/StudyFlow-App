# StudyFlow

StudyFlow is a responsive React + TypeScript study planner that can be installed as a Progressive Web App on supported phones and computers.

## Features

- Responsive desktop and mobile layout.
- Optional Firebase email/password authentication when the publisher configures Firebase.
- Per-user Firestore data under `users/{uid}`, protected by the included Firestore rules.
- Local offline mode using browser localStorage when Firebase is not configured. Local data stays in that browser profile on that device and is not account-protected or synced to other devices.
- Subject management by configured semester count and selected current semester, syllabus units/topics, estimated durations, topic completion, and subject/unit progress.
- PDF and image syllabus extraction with unit/chapter heading suggestions and OCR; import stays behind an editable text and unit/topic review.
- Daily learning log with topic association, notes, date, and estimated duration; learning history stays separate from syllabus and revision completion.
- Study and revision task creation, editing/rescheduling, completion tracking, original-date history, and daily pending/carry-forward views.
- Auto-planning balances topics across subjects, respects estimated durations and five-minute breaks, avoids existing study/revision sessions, and reports topics that do not fit.
- Daily pending list with carry-forward and retained original scheduled-date history.
- Examination calendar with add, edit and delete, selectable topic links, countdowns, and completed/pending preparation portions.
- Study-time, subject/unit, learning, revision, and task analytics based on saved records.
- Opt-in browser reminders while the app is open.
- PWA manifest and generated service worker for installation and static-asset offline caching.

## Data and accounts

Two modes are available:

1. **Offline mode:** choose “Continue on this device”. Data is stored in that browser's local storage. It does not sync to a different device and may be lost if browser storage is cleared.
2. **Cloud account mode:** configure one shared Firebase project owned by the publisher. Students only create their StudyFlow account; they do not create Firebase projects. The same account can then sync its Firestore data across devices.

Cloud mode requires:
- Firebase Authentication with Email/Password enabled.
- A Firestore database.
- The rules in `firestore.rules` published to that database.
- These Vercel/build environment variables: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID`.

The Firebase web configuration is not an Admin credential. Never place Firebase service-account keys in frontend environment variables. Firestore rules must remain enabled to enforce user isolation.

## Local development

```sh
npm install
npm run dev
```

To run cloud mode locally, add the six Firebase web configuration values to `.env.local`.

## Checks and build

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

## Known limitations

- PDF structure detection is heuristic (unit/chapter/module headings); review the extracted text and correct it before import.
- The planner uses round-robin subject balancing and a five-minute break. It does not optimize priority or exam proximity.
- Local mode is single-device only. Cross-device account sync requires the publisher's shared Firebase configuration.
- Browser notifications run only while the app is open; background push delivery and a native Android package are not configured.
- Shared Firebase configuration, published Firestore rules, hosting credentials, deployed-site verification, and multi-account security testing remain external launch requirements.
