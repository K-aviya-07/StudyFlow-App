<div align="center">

# 📚 StudyFlow

### Plan smarter. Study consistently. See your progress.

A responsive study planner for organizing subjects, breaking syllabuses into manageable topics, tracking learning, preparing for exams, and keeping revisions on schedule.

[**Open StudyFlow**](https://studyflow-app-three.vercel.app) · [**Repository**](https://github.com/K-aviya-07/StudyFlow-App)

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-12-FFCA28?logo=firebase&logoColor=black)
![PWA](https://img.shields.io/badge/Installable-PWA-5A0FC8)

</div>

---

## ✨ What is StudyFlow?

StudyFlow brings your study routine into one place. Organize your syllabus, plan daily study sessions, record what you complete, prepare for examinations, and monitor your progress from a phone or computer.

It is built with React and TypeScript, uses Firebase for account-based cloud data, and supports installation as a Progressive Web App (PWA) on compatible browsers.

## 🌟 Features

| Area | What you can do |
| --- | --- |
| **Overview** | See your daily focus, tasks, study activity, and upcoming revisions at a glance. |
| **Subjects & syllabus** | Organize subjects into units and topics, track completion, and monitor syllabus progress. |
| **Syllabus import** | Extract syllabus text from PDFs and images with PDF processing and OCR; review and edit the result before importing. |
| **Learning Log** | Record completed topics, study dates, notes, and study duration. |
| **Timetable** | Generate a study plan, view scheduled sessions, and track completed work. |
| **Pending work** | Review outstanding learning tasks, additional tasks, exams, and revisions. |
| **Exams** | Maintain an examination calendar and organize preparation by subject. |
| **Revisions** | Schedule revision sessions and follow revision progress. |
| **Analytics** | Review subject and syllabus progress to understand how your preparation is going. |
| **Reminders** | Register a browser device for scheduled push reminders for supported study, learning, and revision items. |
| **Installable app** | Install StudyFlow on supported devices and use its app-style interface. |

## ☁️ Your account, synced across devices

StudyFlow uses Firebase Authentication and Cloud Firestore.

1. Create an account or sign in with your StudyFlow email and password.
2. Sign in to the same account on your phone, laptop, or another supported browser.
3. Your cloud-saved study data is associated with your account, so it can be accessed across those devices.

Each account's records are stored beneath its own `users/{uid}` Firestore path. The repository includes owner-scoped Firestore security rules in `firestore.rules`; keep these rules enabled and publish them to the Firebase project.

**Offline/local mode:** If Firebase is unavailable or the app is running without a signed-in cloud account, the app can use browser local storage. Local-mode data belongs only to that browser profile and does not automatically sync to other devices. For cross-device sync, sign in to the same cloud account on each device.

## 🔔 Scheduled reminders

StudyFlow supports browser push notifications through Firebase Cloud Messaging (FCM) and the Cloudflare Worker scheduler.

### Enable reminders

1. Open StudyFlow in a supported browser.
2. Sign in to your cloud account.
3. Open **Settings → Reminders**.
4. Select **Enable reminders** and allow the browser notification permission.
5. Keep notifications allowed for the StudyFlow website in your browser or operating-system settings.

If permission was previously blocked, change the website's notification permission in the browser's site settings, reopen StudyFlow, and enable reminders again.

### How background delivery works

- The app registers the browser's push token against the signed-in user's account.
- The Cloudflare Worker runs on a scheduled cron trigger and checks Firestore for due, incomplete reminder items.
- The worker sends due notifications through Firebase Cloud Messaging.
- Supported scheduled item types include study, learning, and revision records that have a valid date and start time.

**Important:** Push delivery depends on browser/device support, notification permission, a valid registered push token, correct reminder date/time data, and the Firebase/Cloudflare scheduler configuration. Browser and operating-system battery or background restrictions can also affect delivery. A successful deployment or token registration alone does not prove that a notification was delivered; test with a real scheduled reminder while the app is closed. Exam reminders are represented through the app's scheduled study items.

## 🧰 Tech stack

- **Frontend:** React 18, TypeScript, Vite
- **Styling and icons:** project styles, Lucide React
- **Authentication and database:** Firebase Authentication, Cloud Firestore
- **Syllabus processing:** PDF.js and Tesseract.js OCR
- **Installability:** Vite PWA plugin, web app manifest, service worker
- **Background push:** Firebase Cloud Messaging and Cloudflare Worker

## 🚀 Run locally

### Requirements

- Node.js 20 or later
- npm

### Install and start

```bash
git clone https://github.com/K-aviya-07/StudyFlow-App.git
cd StudyFlow-App
npm install
npm run dev
```

Vite prints the local development URL in the terminal (usually `http://localhost:5173`).

The repository includes the public Firebase web-app configuration for the shared StudyFlow project as defaults in `src/firebase.ts`. A normal clone does not need a `.env.local` file. Maintainers can override the defaults with these optional variables:

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Firebase web configuration is client-side configuration; it is not an Admin credential. **Never put Firebase service-account keys or private server secrets in frontend code or Vite environment variables.**

## 🧪 Quality checks

Run these commands before submitting changes:

```bash
npm test
npm run typecheck
npm run build
npm run preview
```

- `npm test` runs the planner and syllabus tests.
- `npm run typecheck` checks the TypeScript project.
- `npm run build` creates the production build in `dist/`.
- `npm run preview` serves the production build locally.

## 🔐 Firebase and deployment setup

For a separate Firebase project or a fresh production environment, maintainers must:

1. Create or select a Firebase project.
2. Enable the required sign-in provider(s) in Firebase Authentication.
3. Create the Cloud Firestore database.
4. Publish the repository's `firestore.rules` and verify account isolation.
5. Add the deployed website domains to Firebase Authentication's authorized domains where required.
6. Configure the Firebase Cloud Messaging web push credentials (including the VAPID public key) for the deployed app.
7. Configure the Cloudflare Worker with the required Firebase service-account secret and project settings, then enable its scheduled trigger.
8. Verify token registration and perform an end-to-end push test on a real supported device.

The deployed StudyFlow instance uses the shared Firebase project configured by its maintainers. Do not expose service-account credentials, private keys, or other server secrets in this repository.

## 📁 Project structure

```text
StudyFlow-App/
├── public/                 # Static assets, manifest and push service worker
├── src/                    # React application and Firebase integration
├── tests/                  # Planner and syllabus tests
├── firestore.rules         # Firestore access-control rules
├── package.json            # Scripts and dependencies
└── vite.config.ts          # Vite and PWA configuration
```

## 🤝 Contributing

1. Create a feature branch from `k`.
2. Make a focused change and add or update tests where appropriate.
3. Run the quality checks listed above.
4. Open a pull request describing the change and how it was tested.

Please avoid committing generated build output, local environment files, service-account keys, or other secrets.

## 📌 Notes and limitations

- Syllabus extraction is automated assistance, not guaranteed-perfect parsing. Always review extracted content before importing it.
- Cross-device synchronization requires signing in to the same Firebase account; local-only data remains in its original browser profile.
- Push notifications require permission and a working FCM/Cloudflare setup. Delivery should be verified on the target browser/device.
- PWA installation and background behavior vary by browser and operating system.

---

<div align="center">

**StudyFlow — make every study session count.** 📖

</div>
