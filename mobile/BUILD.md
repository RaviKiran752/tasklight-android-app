# Tasklight Android — build notes

This repo builds the Tasklight React Native **Android** app (no iOS) and publishes an installable
`.apk` as a GitHub release asset.

## What is here

- `mobile/App.tsx` — the app source. It talks to the live API at https://tasklight-todo.vercel.app
  and uses only `react` + `react-native` core modules (no navigation, icon or storage libraries).
- `.github/workflows/android-apk.yml` — the CI pipeline.

No secrets or database URLs are stored here. The app uses the public API; the database URL stays
server-side on Vercel.

## How CI works

On every push to `main` (or a manual `workflow_dispatch`) the workflow:

1. Sets up Node 20 and JDK 17 on `ubuntu-latest` and uses the runner's preinstalled Android SDK.
2. Scaffolds a fresh React Native 0.76.5 project into `app/` (the generated native project is not
   committed), copies `mobile/App.tsx` over `app/App.tsx`, switches off the C++ new architecture
   (this is a pure-JS app), and installs dependencies.
3. Builds a release APK with `./gradlew assembleRelease`. The React Native release build signs with
   the template debug keystore, so the APK is installable (not Play-Store signed).
4. Uploads `out/tasklight.apk` as a build artifact and attaches it to a prerelease tagged
   `build-<run_number>`.
5. On failure, opens an issue titled `APK build failed #<run_number>` with the tail of the build
   logs and a link to the run.

## Download the APK

Open the repository's **Releases** page and download `tasklight.apk` from the newest
`Tasklight APK build` release. No GitHub login is needed because the repo is public.

## Local reproduction

```bash
# 1. Scaffold the same template CI uses
npx --yes @react-native-community/cli@latest init Tasklight --version 0.76.5 --directory app --skip-install --skip-git-init
cp mobile/App.tsx app/App.tsx
cd app && npm install

# 2. Type-check and bundle (no Android SDK required)
npx tsc --noEmit
npx react-native bundle --platform android --dev false --entry-file index.js \
  --bundle-output /tmp/bundle.js --assets-dest /tmp/assets

# 3. Build the APK (needs JDK 17 + Android SDK)
cd android && ./gradlew assembleRelease
```

## Honest limits

- The APK is compiled on GitHub Actions; this project's development sandbox has no Java or Android
  SDK, so the APK is not built, installed or run there. Installing on a real device is the
  reviewer's check.
- The release build uses the RN template's debug keystore. It installs for testing but is not
  suitable for store distribution.
