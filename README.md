# StudyFlow

A responsive React + TypeScript study planner, designed as an installable Progressive Web App for phones and computers.

## Implemented in this repository

- Responsive desktop and mobile interface.
- Email/password registration, login, logout and password-reset flow using Firebase Authentication.
- Per-account Firestore collections under `users/{uid}`; Firestore rules restrict each user to their own documents.
- Syllabus topic entry and a PDF import workflow with selectable-text extraction, OCR for scanned pages, and an editable preview before import.
- Daily learning log with notes and time estimates.
- Study and revision task entry with a basic consecutive time-slot view.
- Task completion, exam date entry, dashboard summaries and basic analytics.
- Opt-in browser notifications for due study/revision tasks while the app is open.
- PWA manifest, service-worker generation and installable-app configuration.
- GitHub Actions workflow for TypeScript checks and production build.

## One-time publisher setup (not student setup)

The shared Firebase project must be owned and configured by the app publisher. Students do **not** create Firebase projects.

1. Create one Firebase project.
2. Enable Email/Password in Authentication.
3. Create the Firestore database.
4. Publish `firestore.rules`.
5. Set the six `VITE_FIREBASE_*` web configuration values as deployment environment variables (see `.env.example`).

The Firebase web config is intended for client use; Firestore security rules are what enforce per-user access. Never put Firebase Admin/service-account credentials in this frontend. Review the rules and test account isolation before inviting users.

## Local development

```sh
npm install
cp .env.example .env.local
# Fill .env.local with the publisher's Firebase web app config
npm run dev
```

## Verify and build

```sh
npm run typecheck
npm run build
npm run preview
```

GitHub stores source code; it does not itself provide the public app URL. Deploy the generated `dist/` directory to an HTTPS static host and configure the same environment variables there. Set the Firebase authorized domains and password-reset/redirect domains to the deployed host.

## Important limits / remaining release work

This commit is a development foundation, not a production-ready release. The PDF importer currently extracts text and proposes lines as topics; it does not yet semantically classify syllabus units reliably. The timetable currently lays tasks out consecutively and does not yet perform an optimized multi-subject allocation or robust overlap editing. The current exam screen is basic and does not yet support exam-topic linking or preparation progress. Pending-task carry-forward/history, detailed subject/unit hierarchy, full analytics charts, confirmation dialogs and automated end-to-end/security tests remain to be completed.

Browser reminders require notification permission and the app to be open; they are not background push notifications and are not guaranteed when the browser/app is closed. PWA installability depends on HTTPS hosting. No Android APK has been built.

Cross-device cloud sync and real account creation will work only after the publisher configures the single shared Firebase project and deploys the app. No live URL is available until a hosting deployment is completed.
