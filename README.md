# StudyFlow

StudyFlow is a responsive React + TypeScript study planner that can be installed as a Progressive Web App on supported phones and computers.

## Features

- Responsive desktop and mobile layout.
- Shared Firebase email/password authentication for every installation.
- Per-user Firestore data under users/{uid}, protected by the included Firestore rules.
- Optional local offline mode using browser localStorage when Firebase is unavailable. Local data stays in that browser profile on that device and does not sync.
- Subject management, syllabus units/topics, estimated durations, topic completion, and semester progress.
- PDF and image syllabus extraction with OCR and editable review before import.
- Daily learning log with topic association, notes, date, and estimated duration.
- Study and revision task creation, editing/rescheduling, completion tracking, and daily pending/carry-forward views.
- Automatic daily planning, exam calendar, analytics, and opt-in browser reminders while the app is open.
- PWA manifest and generated service worker for installation and static-asset offline caching.

## Shared online accounts

The repository includes the public Firebase web app configuration for the publisher-owned StudyFlow project as the default in src/firebase.ts. A fresh GitHub clone, Codespace, or downloaded project can therefore connect to the same shared Firebase backend without each user creating a Firebase project or manually creating a .env.local file.

Users only create their own StudyFlow email/password account. Their records are stored in their own Firestore path, users/{uid}, and the same account can sync across devices.

The six VITE_FIREBASE_* environment variables are optional overrides for maintainers; they are not required for an ordinary clone or local run. Firebase web configuration is public client configuration, not an Admin credential. Never put Firebase service-account keys in frontend code or environment variables.

For cloud accounts to work, the publisher must also enable Email/Password in Firebase Authentication, create the Firestore database, publish firestore.rules to that database, and add deployed hosting domains to Firebase Authentication's authorized domains if required. Keep the rules enabled to enforce user isolation; do not use public read/write rules.

## Local development

```sh
npm install
npm run dev
```

No Firebase environment file is needed for the shared StudyFlow project. The app uses the shared Firebase defaults automatically.

## Checks and build

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

## Known limitations

- PDF structure detection is heuristic; review extracted text and correct it before import.
- Browser notifications run only while the app is open; background push delivery and a native Android package are not configured.
- Firebase Authentication provider activation, Firestore database creation, publishing Firestore rules, and multi-account security testing remain Firebase Console launch requirements.
