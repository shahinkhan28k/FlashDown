# FlashDown – Multi-Platform Media Downloader & Offline Player

FlashDown is a mobile-first, PWA-installable media downloader and offline HTML5 playback studio built with **React, TypeScript, Tailwind CSS, Express, Zod, Firebase Auth, Cloud Firestore, and IndexedDB**.

---

## Key Features
- **Mobile-First Android Ergonomics**: Dark `#121212` surface, `#FFD21F` accent yellow, 3-tab bottom navigation (`Download`, `Play`, `Settings`), and responsive desktop rail expansion.
- **PWA Share Target (`share_target`)**: Install FlashDown on Android or desktop so sharing a video link from another app routes directly to `/share-target`, inspects the URL, and automatically downloads permitted streams.
- **Smart Link Detection Engine**: Modular provider architecture (`DirectMediaProvider`, `YouTubeProvider`, `TikTokProvider`, `TwitterProvider`, `SoundCloudProvider`, `FacebookProvider`, `InstagramProvider`, `GenericAuthorizedMediaProvider`). Never bypasses DRM or restricted platforms—offers official embedded players or API setup guidance when direct download is restricted.
- **High-Speed HTTP Range Download Manager**: Concurrent queue, real-time KB/s & MB/s speed, ETA, Pause/Resume via `Range: bytes=...`, retry, duplicate detection, and offline IndexedDB storage.
- **Built-in HTML5 Media Player**: Video & background audio playback, seek bar, `0.5x–2x` speed, volume, Picture-in-Picture, fullscreen, and `.vtt` subtitle loading.
- **Download Tools**: Recoverable Trash, PIN-locked Private Vault (IndexedDB), WhatsApp Status Saver local media picker, and App Storage Analyzer.
- **Firebase Auth & Firestore Sync**: Google Sign-In + Guest Mode, owner-isolated Firestore security rules, and admin operations console (`/admin`).

---

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and populate any optional platform API keys you hold:
   - `YOUTUBE_API_KEY` (Official YouTube Data API v3 search)
   - `FACEBOOK_ACCESS_TOKEN` / `INSTAGRAM_ACCESS_TOKEN` (Meta Graph API)
   - `TIKTOK_CLIENT_KEY` & `TIKTOK_CLIENT_SECRET` (TikTok Display API)
   - `TWITTER_BEARER_TOKEN` (X API v2)
   - `SOUNDCLOUD_CLIENT_ID` (SoundCloud API)
   - `ADMIN_EMAILS` (Comma-separated verified admin Google emails)

3. **Run development server (Express + Vite on port 3000)**:
   ```bash
   npm run dev
   ```

4. **Run tests & type checks**:
   ```bash
   npm run lint
   npm test
   npx eslint firestore.rules
   ```

5. **Production build & start**:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

---

## REST API Documentation

| Endpoint | Method | Auth | Description |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | Server health and provider credential configuration status. |
| `/api/media/inspect` | `POST` | Public (Rate-limited) | Body `{ "url": "..." }`. Validates URL (SSRF-guarded), detects provider, fetches oEmbed/HEAD metadata, returns genuine available formats & permission status. |
| `/api/media/stream` | `GET` | Public (Rate-limited) | Query `?url=...&filename=...&download=0|1`. Streams verified direct video/audio bytes with `Range` support (`206 Partial Content`) and MIME validation. |
| `/api/youtube/search` | `GET` | Public | Query `?q=...`. Official YouTube Data API v3 search when `YOUTUBE_API_KEY` is configured. |
| `/api/samples/:file` | `GET` | Public | Serves built-in royalty-free sample MP4/MP3 streams with `Accept-Ranges: bytes`. |
| `/api/admin/overview` | `GET` | Firebase Bearer (Admin) | Returns server telemetry, active sessions, platform counts, and runtime config. |
| `/api/admin/config` | `PUT` | Firebase Bearer (Admin) | Updates maintenance mode, rate limits, and max file size MB. |

---

## Native Android & Google Play Store Migration Guide (`com.flashdown.app`)

1. **Share Sheet Integration**: Register an `<intent-filter>` for `android.intent.action.SEND` (`text/plain`) in `AndroidManifest.xml` routing to `ShareReceiverActivity.kt`.
2. **Background Resumable Downloads**: Replace browser `fetch` streaming with Android `WorkManager` + foreground `DownloadService` using OkHttp `Range` headers and `Storage Access Framework` (`ACTION_OPEN_DOCUMENT_TREE`) to write into user-selected `Downloads/FlashDown`.
3. **Media Playback**: Use `androidx.media3:media3-exoplayer` with `MediaSessionService` for background audio and Picture-in-Picture.
4. **WhatsApp Status Saver**: Request user-approved SAF folder permission on the accessible WhatsApp `.Statuses` directory; never attempt unauthorized access to protected app data.
5. **Play Store Compliance & Data Safety**:
   - Declare email/profile ID collection strictly for optional Google Sign-In cloud sync.
   - Maintain a clear copyright complaint contact (`dmca@flashdown.app`) and honor platform terms of service.
