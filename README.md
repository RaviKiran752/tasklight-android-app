# Tasklight Android

Public build repo for the Tasklight React Native Android app (Android only).

- `mobile/App.tsx` — the app source (from the company to-do project).
- `.github/workflows/android-apk.yml` — CI that scaffolds React Native 0.76.5, builds `assembleRelease`, and attaches `tasklight.apk` to a GitHub Release.

The app talks to the live API at https://tasklight-todo.vercel.app. No secrets or database URLs live in this repo; the build runs on GitHub Actions.
