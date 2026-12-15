# StudyFlow

StudyFlow is a responsive React + TypeScript study planner that can be installed as a Progressive Web App on supported phones and computers.

## Features

- Responsive desktop and mobile layout.
- Optional Firebase email/password authentication when the publisher configures Firebase.
- Per-user Firestore data under `users/{uid}`, protected by the included Firestore rules.
- Local offline mode using browser localStorage when Firebase is not configured. Local data stays in that browser profile on that device and is not account-protected or synced to other devices.
- Manual syllabus topic entry with estimated study time.
- PDF syllabus text extraction and OCR for scanned pages, with editable preview before importing.
- Daily learning log with notes and estimated duration.
- Study and revision task creation, completion tracking and timetable view.
- Basic auto-planning: balances topics across subjects in rotation and fits their estimated durations into the chosen time window.
- Daily pending list with carry-forward to the next day.
- Examination calendar with add, edit and delete.
- Basic progress analytics.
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
npm run typecheck
npm run build
npm run preview
```

## Known limitations

- The PDF importer extracts text and suggests lines as topics; it does not reliably infer a full syllabus hierarchy or semantic topic structure.
- Auto-planning uses round-robin subject balancing and topic duration. It is not an advanced optimizer and does not yet account for breaks, priorities, exam proximity or manually reserved time slots.
- Browser reminders run only while the app is open and permission is granted; they are not guaranteed background push notifications.
- Local mode is single-device only. Cross-device account sync requires the publisher's shared Firebase configuration.
- End-to-end browser testing and multi-account Firestore security testing are still required before a public cloud-account launch.
