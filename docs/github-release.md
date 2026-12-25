# Update Gymix on GitHub

## Publish the source changes

Use a fresh clone of your existing GitHub repository. This keeps the original commits and release tags. Copy the HTTPS clone URL from **Code** on the repository page.

Run PowerShell in the folder containing the downloaded source ZIP. Replace the example URL with your repository URL. Run each command separately and stop if it reports an error.

```powershell
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git Gymix-update
Set-Location Gymix-update
git status --short
git branch --show-current
```

Check that the project root contains the existing Gymix `app.json`, `app/` and `package.json`. If Gymix lives in a subfolder, extract the source files into that subfolder. For a repository with Gymix at its root, run the following.

```powershell
Expand-Archive -LiteralPath ../Gymix-v1.1.0-source.zip -DestinationPath . -Force
git add -A
git diff --cached --stat
git diff --cached --check
```

Review the changes, especially any files edited on GitHub since 1.0.0. The archive contains a complete source snapshot. Keep any separate GitHub edits you need before committing.

```powershell
git commit -m "Release Gymix 1.1.0 with exercise groups, supersets and measurement reports"
git push
```

For a protected default branch, create a branch with `git switch -c codex/gymix-1.1.0` before committing. Push with `git push -u origin codex/gymix-1.1.0` and merge the pull request before tagging.

## Publish the Android update

1. Open **Releases → Draft a new release** in your existing GitHub repository.
2. Choose **Create new tag** and enter `v1.1.0`. Target the updated default branch. Use **Gymix 1.1.0** as the title.
3. Copy the release notes below into the description.
4. Attach `Gymix-v1.1.0.apk` and `Gymix-v1.1.0.apk.sha256`. GitHub generates source archives from the tag.
5. Publish the release and verify the two assets on the release page. Keep v1.0.0 available for earlier downloads.

### Release notes

- Build each training day from the full exercise library. Rename groups, mix body parts, and move exercises between groups.
- Create supersets from an exercise’s menu. Gymix prompts for the paired exercise and starts rest after both sets.
- See current weight and measurements in Profile, with separate log pages and same-day weight comparisons.
- Enter multiple body measurements for one date and save them together. Leave any unmeasured fields blank.
- Review changes by body part in Statistics using week, month, year, or all-time filters.
- Find the exercise library above Preferences in Settings.

Android users can install this update over the original Gymix 1.0.0 APK signed with the same key.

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
& "$($buildTools.FullName)/apksigner.bat" sign --ks "C:/private/gymix-release.p12" --ks-key-alias gymix --out "release/Gymix-v1.1.0.apk" "android/app/build/outputs/apk/release/app-release.apk"
& "$($buildTools.FullName)/apksigner.bat" verify --verbose "release/Gymix-v1.1.0.apk"
```

Keep the original release keystore and its password backed up privately. For a locally signed APK prepared in the original workspace, those files are kept in `.release-signing/` and excluded from the source ZIP. APK updates for the same Android package must use the same signing key and a higher `expo.android.versionCode` in `app.json` for local builds. If switching to EAS, configure it to use the same key before distributing updates. See [Android app signing](https://developer.android.com/studio/publish/app-signing).
