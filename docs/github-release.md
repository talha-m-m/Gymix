# Upload Gymix to GitHub and publish the Android APK

## Upload the source

1. Create an empty GitHub repository named **Gymix**. Leave the README, license, and Git ignore options unchecked.
2. Extract the prepared source ZIP into a new folder. Open a terminal in the extracted folder that contains `package.json`. The ZIP contains the current app and documentation, without the old Replit commit history, local dependencies, or build outputs.
3. Initialize Git and push. Replace `YOUR_GITHUB_USERNAME` with your GitHub username.

```sh
git init -b main
git add .
git status --short
git commit -m "Initial Gymix release"
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/Gymix.git
git push -u origin main
```

If the remote already has commits you want to keep, clone it first, copy the source files into that clone, and commit there. For authentication help, see [GitHub's guide to adding local code](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github).

## Publish an APK

1. In the GitHub repository, open **Releases → Draft a new release**.
2. Create tag `v1.0.0` from the commit you want to release and use **Gymix 1.0.0** as the title.
3. Attach the signed `Gymix-v1.0.0.apk` as a binary asset. If a checksum is supplied, attach it alongside the APK.
4. Install the APK on an Android device, then open Gymix without Metro and smoke-test logging a set before publishing.
5. Add release notes and select **Publish release**.

APK files, Android signing keys, and signing credentials stay out of Git. GitHub publishes the installer separately as a [release asset](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository).

## Rebuild an APK

### Use Expo Application Services

Install the dependencies first. Sign in with your own Expo account and initialize the project on that account.

```sh
pnpm install --frozen-lockfile
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile release-apk
```

The `release-apk` profile produces an installable APK. Download it from the resulting EAS build page. See [Expo's APK build guide](https://docs.expo.dev/build-reference/apk/). Use the separate `production` profile for a Google Play app bundle.

### Build locally on Windows

Install Android Studio, Android SDK Platform 37, Build Tools 37, NDK 27.1.12297006, and JDK 17. Set `ANDROID_HOME` and `JAVA_HOME` to those installations. Use a short path for the source folder and a fresh dependency install with pnpm's hoisted layout to avoid Windows path-length errors in native modules.

```powershell
pnpm install --frozen-lockfile --config.node-linker=hoisted
pnpm exec expo prebuild --platform android --no-install
Push-Location android
.\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64"
Pop-Location
```

If Windows reports a long native build path, extract a fresh copy into a short physical path such as `C:\Gymix` and reinstall there. A mapped drive can still resolve to the original long path during native compilation.

The generated APK is `android/app/build/outputs/apk/release/app-release.apk`. The generated Gradle project may use the default debug signing key, so sign the distributable with your private release keystore using Android SDK Build Tools' `apksigner`. `apksigner` prompts for the password when it is omitted from the command.

```powershell
$buildTools = Get-ChildItem "$env:ANDROID_HOME/build-tools" -Directory |
  Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
New-Item -ItemType Directory -Force release | Out-Null
& "$($buildTools.FullName)/apksigner.bat" sign --ks "C:/private/gymix-release.p12" --ks-key-alias gymix --out "release/Gymix-v1.0.0.apk" "android/app/build/outputs/apk/release/app-release.apk"
& "$($buildTools.FullName)/apksigner.bat" verify --verbose "release/Gymix-v1.0.0.apk"
```

Keep the original release keystore and its password backed up privately. For a locally signed APK prepared in the original workspace, those files are kept in `.release-signing/` and excluded from the source ZIP. APK updates for the same Android package must use the same signing key and a higher `expo.android.versionCode` in `app.json` for local builds. If switching to EAS, configure it to use the same key before distributing updates. See [Android app signing](https://developer.android.com/studio/publish/app-signing).
