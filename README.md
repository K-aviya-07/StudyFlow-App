<div align="center">

<img src="public/icon-192.png" width="104" alt="StudyFlow app icon" />

# StudyFlow

### Plan smarter. Study consistently. See your progress.

A personal study workspace to organize subjects and syllabuses, plan study sessions, record completed learning, prepare for exams and keep revisions on track.

[**Open StudyFlow**](https://studyflow-app-three.vercel.app) · [**Explore the repository**](https://github.com/K-aviya-07/StudyFlow-App)

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-12-FFCA28?logo=firebase&logoColor=black)
![PWA](https://img.shields.io/badge/Installable-PWA-5A0FC8)

</div>

![StudyFlow product showcase — designed illustration, not a live application screenshot](docs/images/readme-showcase.svg)

<p align="center"><sub>StudyFlow feature illustration. The app icon above is the actual icon asset from this repository.</sub></p>

---

## 🌟 Your study toolkit

| Workspace | What it helps you do |
| --- | --- |
| **Overview** | See today's focus, study activity, upcoming exams and revision plans. |
| **Subjects & syllabus** | Organize subjects into units and topics and follow completion progress. |
| **Syllabus import** | Extract syllabus text from PDFs and images using PDF processing and OCR. |
| **Learning Log** | Record completed topics, dates, notes and study duration. |
| **Timetable** | Generate a study plan and track scheduled sessions. |
| **Pending** | Review incomplete learning, additional tasks, exams and revisions. |
| **Exams & revisions** | Maintain exam details and plan revision sessions. |
| **Analytics** | Understand subject and syllabus progress. |
| **Reminders** | Receive scheduled push reminders on supported browsers and devices. |

## 🧭 A simple study cycle

1. Add your subjects and syllabus.
2. Plan study sessions with the timetable.
3. Complete a topic and record it in the Learning Log.
4. Follow syllabus completion and pending work.
5. Prepare for exams and schedule revisions.
6. Review your progress in Analytics.

## ☁️ Account and cross-device data

StudyFlow uses **Firebase Authentication** and **Cloud Firestore**.

- Sign in with your account on each device to access account-linked cloud data.
- User records are organized under the `users/{uid}` Firestore path.
- The repository includes owner-scoped rules in `firestore.rules`.

Without a signed-in cloud account, local browser data may remain on that device and will not automatically sync to another device. Configure and publish the Firebase rules for your environment.

## 🔔 Scheduled reminders

The reminder flow uses **Firebase Cloud Messaging (FCM)** and a **Cloudflare Worker scheduler**.

1. Sign in using a supported browser.
2. Open **Settings → Reminders**.
3. Enable reminders and allow notification permission.
4. Keep site notifications enabled in browser and operating-system settings.

Delivery also depends on valid push-token registration, correct schedule data, and working Firebase and Cloudflare configuration. Test a scheduled reminder with the app closed; setup alone does not guarantee delivery on every device.

## 🧰 Technology

- **Frontend:** React 18, TypeScript, Vite
- **UI:** Lucide React and project styles
- **Authentication & database:** Firebase Authentication, Cloud Firestore
- **Syllabus processing:** PDF.js, Tesseract.js OCR
- **Installability:** Vite PWA plugin, web app manifest and service worker
- **Push notifications:** Firebase Cloud Messaging and Cloudflare Worker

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

Never place Firebase Admin service-account credentials or other private server secrets in frontend code.

## 🧪 Quality checks

```bash
npm test
npm run typecheck
npm run build
npm run preview
```

## 📁 Project structure

```text
.
├── public/                 # App icons, PWA manifest and service worker
├── src/
│   ├── App.tsx             # Main application
│   ├── planner.ts          # Study planning logic
│   ├── syllabus.ts         # Syllabus parsing
│   ├── firebase.ts         # Firebase setup
│   └── *.css               # Application styles
├── tests/                  # Planner and syllabus tests
├── firestore.rules
└── README.md
```

## 👩‍💻 Author

**Kaviya Dharshini C**

<div align="center">Made to make consistent learning easier 📚</div>
