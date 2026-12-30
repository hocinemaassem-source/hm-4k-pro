# HM 4K Pro (`com.hm4kpro.app`)

Standalone, 100% offline Android (Capacitor) & PWA Video and Photo Enhancer with a luxury gold/black RTL Arabic interface and real-time WebGL2 processing.

## Features
- **100% Offline Processing**: Zero cloud uploads; all video and image rendering runs locally on-device via WebGL2.
- **Unified Video & Photo Enhancement**: Shared GLSL ES 3.00 fragment shader (`src/engine/webglProcessor.js`) supporting Sharpen, Contrast, Vibrance, Horizontal Glow, and Glow Range.
- **Interactive Before/After Split-Screen**: Real-time draggable comparison slider (`قبل` / `بعد`) with 3 presets (`CapCut 4K Glow`, `TikTok 8K Sharp`, `Cinema Clean`) and manual fine-tuning.
- **High-Bitrate Offline MP4 Video Exporter**: WebCodecs (`VideoEncoder` H.264) + `mp4-muxer` (15–25 Mbps, Original / 1080p / 4K Ultra HD) with audio preservation, per-frame memory cleanup, progress/ETA/cancel, and automatic `MediaRecorder` fallback.
- **High-Res Image Exporter**: Offscreen WebGL2 export in `1x`, `2x HD`, or `4K Ultra` (`JPEG 95%` or lossless `PNG`).
- **Native Android Integration**: Saves directly to `Documents/HM4KPro/` via `@capacitor/filesystem`, native Share via `@capacitor/share`, dark/light `@capacitor/status-bar`, and hardware Back button handling via `@capacitor/app`.

## Pinned Build Matrix
- **Node.js**: `20` (LTS)
- **Java JDK**: `17` (Temurin)
- **Gradle**: `8.7` (AGP `8.5.2`)
- **Android SDK**: `compileSdk 35`, `targetSdk 35`, `minSdk 24`

## Local Development
```bash
npm ci
npm run dev
```

## Build & Sync Android APK
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
The Debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Signed Release APK (GitHub Actions / Local)
Set the following environment variables (or GitHub repository secrets) to build a signed release APK:
- `ANDROID_KEYSTORE_BASE64` (GitHub Actions secret — Base64-encoded `.keystore` / `.jks`)
- `KEYSTORE_FILE` (local path to `.keystore` / `.jks`)
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS`
- `KEY_PASSWORD`

If signing variables are unset, `assembleRelease` falls back safely to debug signing. Never commit `.keystore`, `.jks`, or `local.properties` files.
