<div align="center">

![StudyFlow](https://capsule-render.vercel.app/api?type=waving&color=0:4f46e5,50:7c3aed,100:db2777&height=220&section=header&text=StudyFlow&fontSize=58&fontColor=ffffff&fontAlignY=36&desc=Plan%20smarter.%20Study%20consistently.%20See%20your%20progress.&descAlignY=58&descSize=16)

### Your study routine, organized in one place.

A responsive study planner to organize subjects and syllabuses, build timetables, log completed learning, prepare for exams, schedule revisions, and understand your progress.

[**🚀 Open StudyFlow**](https://studyflow-app-three.vercel.app) · [**View repository**](https://github.com/K-aviya-07/StudyFlow-App)

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-12-FFCA28?logo=firebase&logoColor=black)
![PWA](https://img.shields.io/badge/Installable-PWA-5A0FC8)

</div>

---

## 🌟 Features

| Workspace | What it offers |
| --- | --- |
| Overview | Daily focus, tasks, study activity, and upcoming revisions. |
| Subjects & syllabus | Organize subjects into units and topics and track completion. |
| Syllabus import | Extract text from PDFs and images with PDF processing and OCR; review before importing. |
| Learning Log | Record completed topics, dates, notes, and study duration. |
| Timetable | Generate a study plan and track scheduled sessions. |
| Pending work | Review incomplete learning, additional tasks, exams, and revisions. |
| Exams & revisions | Maintain an exam calendar and schedule revision sessions. |
| Analytics | Understand subject and syllabus progress. |
| Reminders | Scheduled push reminders on supported browsers and devices. |

## 🧭 Study workflow

```mermaid
flowchart TD
 A[Add subjects and syllabus] --> B[Plan a timetable]
 B --> C[Study a scheduled topic]
 C --> D[Record it in Learning Log]
 D --> E[Track syllabus progress]
 E --> F[Prepare for exams and revisions]
 F --> G[Review Analytics]
```

## ☁️ Account and cross-device data

StudyFlow uses **Firebase Authentication** and **Cloud Firestore**.

1. Create an account or sign in.
2. Sign in with the same account on your phone and laptop.
3. Access cloud-saved study data associated with that account.

Records are stored under each account's `users/{uid}` Firestore path. The repository includes owner-scoped rules in `firestore.rules`; publish and maintain these rules in Firebase.

**Local mode:** Without a signed-in cloud account, data may be stored in that browser's local storage and will not automatically sync to other devices.

## 🔔 Scheduled reminders

The reminder system uses **Firebase Cloud Messaging (FCM)** and a **Cloudflare Worker scheduler**.

1. Sign in using a supported browser.
2. Open **Settings → Reminders**.
3. Enable reminders and allow notification permission.
4. Keep notifications enabled for the site in browser and operating-system settings.

The app registers a browser push token. The scheduled Worker checks Firestore for due, incomplete supported study, learning, and revision items and sends notifications through FCM.

> Delivery depends on device/browser support, notification permission, a valid push token, correct schedule data, and working Firebase and Cloudflare configuration. Background restrictions may affect delivery. Test a real scheduled reminder with the app closed; deployment or token registration alone does not confirm delivery.

## 🧰 Tech stack

- **Frontend:** React 18, TypeScript, Vite
- **UI:** project styles, Lucide React
- **Authentication & database:** Firebase Authentication, Cloud Firestore
- **Syllabus processing:** PDF.js, Tesseract.js OCR
- **Installability:** Vite PWA plugin, web app manifest, service worker
- **Push notifications:** Firebase Cloud Messaging, Cloudflare Worker

## 🚀 Run locally

**Requirements:** Node.js 20 or later and npm.

```bash
git clone https://github.com/K-aviya-07/StudyFlow-App.git
cd StudyFlow-App
npm install
npm run dev
```

Vite prints the local development URL (usually `http://localhost:5173`).

Optional Firebase environment overrides:

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Firebase web configuration is client-side configuration, not an Admin credential. Never put service-account keys or private server secrets in frontend code.

## 🧪 Quality checks

```bash
npm test
npm run typecheck
npm run build
npm run preview
```

- `npm test` — planner and syllabus tests
- `npm run typecheck` — TypeScript checks
- `npm run build` — production build
- `npm run preview` — preview the production build

## 🔐 Deployment checklist

For a new environment, configure Firebase Authentication, Firestore and its security rules, authorized domains, Firebase messaging, and the Cloudflare Worker secrets/database/scheduled trigger. Then deploy the frontend and test sign-in, cross-device data access, and real push delivery.

## 👩‍💻 Author

**Kaviya Dharshini C**

<div align="center">Made to make consistent learning easier 📚</div>
