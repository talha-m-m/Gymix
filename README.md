# Gymix

Gymix is an offline workout planner and training log for Android and iOS. It keeps plans, completed workouts, personal records, and body measurements on the device.

- Build training plans and reorder body-part sections and exercises.
- Log sets, track bodyweight exercises, and start an adjustable rest timer automatically.
- Search the exercise library by name, muscle, or equipment, and add custom exercises.
- Browse workout history by week, month, year, or all time.
- Compare body measurements with same-day weight logs, and export or restore local backups.

## Tech stack

| Area | Technology |
| --- | --- |
| App code | TypeScript and React (TSX), with JavaScript for build configuration |
| Mobile and web | Expo SDK 58, React Native 0.88, Expo Router, and React Native Web |
| Local data | React Context, SQLite and SQL on Android and iOS, and AsyncStorage on web |
| Graphics and interaction | React Native SVG for anatomy diagrams and charts, Reanimated and Gesture Handler for motion and drag interactions |
| Android distribution | Expo Prebuild, Gradle, Android SDK, and the EAS Build APK profile |
| Development tools | Node.js, pnpm, Metro, and Babel |

## Screenshots

These screenshots were captured from the running app in a phone-width browser preview.

| Home | Exercise Library | Statistics |
| :---: | :---: | :---: |
| <img src="docs/screenshots/home.jpg" width="245" alt="Home dashboard with front and back muscle coverage diagrams and the current training week"> | <img src="docs/screenshots/library.jpg" width="245" alt="Exercise Library with search, muscle filters, equipment filters, and exercise cards"> | <img src="docs/screenshots/statistics.jpg" width="245" alt="Statistics with time filters, training totals, body weight, body-part frequency, and personal records"> |

## Run locally

Install Node.js 24 LTS and pnpm 9.15.4, then run:

```sh
pnpm install --frozen-lockfile
pnpm exec expo start --go
```

Open the QR code in an Expo Go version that supports SDK 58. To check TypeScript, run `pnpm run typecheck`.

For an installable Android build, see the [GitHub upload and Android release guide](docs/github-release.md).

## Architecture

Gymix uses Expo SDK 58, React Native, Expo Router, and TypeScript. The app has no required backend. Native builds persist data in SQLite. The browser preview uses AsyncStorage.

```mermaid
flowchart LR
    User["User"] --> Routes["Expo Router screens<br/>app/"]
    Routes --> UI["Shared UI and charts<br/>components/"]
    Routes --> Catalog["Exercise catalog and muscle data<br/>data/"]
    Routes --> Store["AppDataProvider<br/>context/AppDataContext.tsx"]
    Store --> Native["SQLite on Android and iOS<br/>context/database.ts"]
    Store --> Web["AsyncStorage on web"]
    Store --> Backups["User-created backups<br/>SQL on native, JSON on web"]
```

When a set is saved, the workout screen records the set, starts the rest timer, and updates the shared store. History and Statistics read from that same store.

```mermaid
sequenceDiagram
    actor User
    participant Workout as Workout screen
    participant Store as AppDataProvider
    participant Storage as Local storage
    User->>Workout: Save a set
    Workout->>Store: Add reps, weight, and load type
    Workout->>Workout: Start rest countdown
    Store-->>Workout: Refresh current session
    Store->>Storage: Save updated workout data
```

| Directory | Responsibility |
| --- | --- |
| `app/` | Tabs, training plans and days, live sessions, exercise library, and profile |
| `components/` | Navigation, muscle maps, measurement controls, and shared interface elements |
| `context/` | App state, persistence, schema, and backup handling |
| `data/`, `types/` | Exercise definitions, muscle mappings, and data models |
| `assets/`, `patches/` | App images and the compatibility patch applied by pnpm |

## Developer

Developed by **TMM**. [GitHub](https://github.com/talha-m-m) · [LinkedIn](https://www.linkedin.com/in/talhamm/)
