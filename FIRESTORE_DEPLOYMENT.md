# Firebase Deployment & Operations Guide

## Architecture
- **Live Display (`/`, `/?mode=obs`)**: Public read-only view subscribing to Firestore `onSnapshot` listeners on `tournament/config`, `standings`, `matches`, and `teams` with IndexedDB offline persistence enabled.
- **Admin Console (`/admin`)**: Protected by Firebase Google Sign-In (`signInWithPopup`) and an allowlist in Firestore (`admins/{email}`), with atomic `writeBatch` publishing.

## Deploying Rules & Hosting
1. Install Firebase CLI if deploying outside AI Studio:
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
2. Build the production bundle:
   ```bash
   npm run build
   ```
3. Deploy Firestore Security Rules and Hosting:
   ```bash
   firebase deploy --only firestore:rules,hosting
   ```
4. Configure SPA rewrites in `firebase.json` so `/admin` resolves cleanly to `/index.html`:
   ```json
   {
     "hosting": {
       "public": "dist",
       "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
       "rewrites": [{ "source": "**", "destination": "/index.html" }]
     },
     "firestore": {
       "rules": "firestore.rules"
     }
   }
   ```
5. Review `firestore.rules` before broad public distribution. The bootstrapped owner email (`parkarsaad350@gmail.com`) can add or remove additional admin emails directly inside `/admin` -> Settings -> Admin Allowlist.
