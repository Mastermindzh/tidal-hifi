# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [9.1.0]

### added

- Discord: option to cycle the compact status between the artist and the track title every 10 seconds (fixes #1027)
- Theming: the selected user theme is re-applied live when its CSS file changes on disk, without a restart or interrupting playback (#1034)
- Windows and macOS release builds are now VMP signed through castlabs EVS. TIDAL's DRM expects that signature on those platforms; without it playback stops with error S6007 (#993). Builds you make yourself are not signed, see [known issues](./docs/known-issues.md#drm-not-working-on-windows-error-s6007).

### fixes

- Media keys not working when running as a Flatpak: the MPRIS player now registers under the Flatpak app ID (#1031)
- macOS: the tray icon was drawn at its full size, making it huge or pushing it out of the menu bar entirely. Icons taller than the menu bar are now scaled down (#1035)
- macOS: fixed the application menu label and stopped creating the Linux-only MPRIS service on other platforms. Errors during startup, including the API failing to start, are now logged and shown in a dialog instead of being silently swallowed (#1035)
- macOS: the app is now ad-hoc code signed. Unsigned builds, such as 9.0.1, are reported by macOS as "damaged" after downloading; signed ones get the regular "could not verify" prompt instead, see [known issues](./docs/known-issues.md#macos-refuses-to-open-the-app-not-opened-or-damaged).
- GNOME Shell freezing on every track change and play/pause while MPRIS is enabled: the new advanced setting "Local MPRIS album art" publishes the downloaded album art instead of the remote image URL (#1029). Album art is now downloaded to `album-art/` in the config folder, one file per cover, and cleaned up on startup.
- Security: the API's `/current/image` endpoint and desktop notifications now only read the downloaded album art, instead of any file path reported by the web page.

## [9.0.1]

### fixes

- Play queue not visible in the Now Playing view when the custom titlebar is enabled (fixes #1023)

### changed

- Migrated formatting from Prettier to oxfmt

## [9.0.0]

### Breaking changes

- **TIDAL Hi-Fi no longer disables Chromium's sandbox at runtime.** The `no-sandbox` and `disable-seccomp-filter-sandbox` switches were appended after Electron had already started its Linux zygote processes, leaving child processes in an inconsistent sandbox state (fixes #1007).
  - The packaged Linux desktop entries (deb, rpm, pacman, snap, AUR) now pass `--no-sandbox` at launch instead. Starting `tidal-hifi` from a terminal, running an AppImage or tar.gz directly, or using a custom launcher requires passing `--no-sandbox` yourself if you need it.
  - The "Disable renderer sandbox" setting only affects the app's own windows and no longer disables Chromium's global sandbox.
  - On Windows and macOS the global sandbox is now enabled.

### added

- Remote control web player: an optional, mobile-friendly page served at `/remote` that controls playback (play/pause, next/previous, seek, volume, shuffle, repeat, favorite) from another device. Enable it with the new "Remote control player" API setting; set the API hostname to `0.0.0.0` to reach it from your phone.
- Auto-hide scrollbars: a new UI setting that only shows scrollbars while hovering a scrollable area, mirroring the Tidal web player (fixes #850)
- Open external links in browser: a new UI setting that opens non-Tidal links (e.g. artist websites) in your default browser instead of a new app window (fixes #463)
- Seek hotkeys: configurable "Seek backward" (`shift+left`) and "Seek forward" (`shift+right`) shortcuts to rewind/fast-forward the current track by 5 seconds (#531)
- API endpoints to play a track, album or playlist by its Tidal ID, replacing the current queue: `POST /player/play/track/{id}`, `/player/play/album/{id}` and `/player/play/playlist/{id}` (#727).
- ARM64 (aarch64) builds are now produced for Linux, enabled by castlabs Electron's official `linux-arm64` support. The `deb`, `rpm`, `pacman`, `tar.gz` and `AppImage` targets now ship both `x64` and `arm64` artifacts, and an arm64 snap is built and published from a native arm runner.

### fixes

- Discord RPC now automatically reconnects when the IPC socket drops (Discord restarting, the RPC bridge going away, etc.) instead of giving up. The client retries with a capped exponential backoff and re-publishes the current presence once the connection is restored (fixes #1012)
- Gray/blank screen and renderer crashes on Linux (Wayland) caused by sandbox switches being appended after Electron startup - the switches are no longer added at runtime (fixes #1007), and `--no-sandbox` is now passed at launch via the bundled desktop entries, the AUR `.desktop`, and the dev `start` script instead.
- tidal:// urls forwarded correctly when single-instance lock is on
- Adblock now has a note detailing the slow-down behavior for some users
  - it now has an internal whitelist for some account URLs

### changed

- The "Disable sandbox" advanced setting is now labelled "Disable renderer sandbox" and its help text clarifies that it only affects the app's own windows; Chromium's global sandbox is controlled by launching with `--no-sandbox` (which the packaged Linux desktop entries now do by default).

### docs

- Reworked the Discord RPC + Flatpak documentation: the unreliable Flatseal `xdg-run/discord-ipc-0` workaround for native Discord/Vesktop has been replaced with a recommendation to use the [discord-flatpak-rpc-bridge](https://github.com/Arcitec/discord-flatpak-rpc-bridge) (#1010)

## [8.1.3]

### fixes

- ListenBrainz submissions no longer fail with HTTP 400 - `music_service` is now sent as a bare domain instead of a full URL, and an empty `release_name` is omitted
- SIGTRAP crash on launch on newer Linux kernels - `dbus-next` is now pinned to a fork that drops the native `usocket` module and uses Node's built-in `net.createConnection` for abstract/path sockets, fixing #1000 and #1002. This also removes the need for the `util.isError` compat shim (#977).

## [8.1.2]

### fixes

- stray `256x256 copy.png` removed

## [8.1.1]

- Fixed electron-builder not including desktop-init.sh bug [electron-userland/electron-builder#10002](https://github.com/electron-userland/electron-builder/issues/10002)

## [8.1.0]

### added

- Custom (themeable) titlebar. Collaborated with [Rex2630](https://github.com/rex2630)
- Transparent theme
- Added tv-mode as an advanced settings in alpha mode.
- Added a "Prevent system sleep during playback" setting so the system/monitor can sleep even while playing - fixes #732
- Added an advanced "Downscale notification album art" flag (off by default) that shrinks notification images to work around notification daemons that freeze on large DBus image payloads - mitigates #642

### fixes

- player state (timestamps, progress bar, seek position & volume) is now read from the active audio buffer instead of a hardcoded element, fixing broken Discord timestamps and progress bar after TIDAL's gapless playback switches buffers, thanks to [AleksandarN-BG](https://github.com/AleksandarN-BG)
- Discord rich presence no longer emits a bogus `00:00` / `00:00` during track changes and now updates when scrubbing/seeking
- util.isError compat shim added
- Themes have slight UI fixes by -[Rex2630](https://github.com/rex2630)
- Mac OS now uses "vibrancy" instead of transparency by -[Rex2630](https://github.com/rex2630)
- Notification support is checked before sending notifications - fixes #665

### changed

- the version shown in the settings' About section is now derived from the app version automatically, so it no longer has to be updated by hand

## [8.0.0]

### added

- artist skipping is now case insensitive
- more settings apply live, including theme switching 🥳
- Everforest theme added by [Ble4K](https://github.com/Ble4K)
- opt-in window transparency

### changed

- Migrated from Biome back to oxlint (linting) and Prettier (formatting)

### fixes

- added proper `seeked` updates to mpris when actual and expected playtime differ
- multi artists tracks now report all artists in MPRIS, API & discord thanks to [AleksandarN-BG](https://github.com/AleksandarN-BG)
- hard reload now bypasses caching, fixes [#956](https://github.com/Mastermindzh/tidal-hifi/issues/956) by [floze-the-genius](https://github.com/floze-the-genius)
- transparent window now maximizes to fill the whole screen on Linux, fixes [#866](https://github.com/Mastermindzh/tidal-hifi/issues/866)
- ListenBrainz scrobbling is now more resilient: requests time out and retry transient network errors ("socket hang up"), and an unknown track duration is no longer sent as `0` (which the API rejected with HTTP 400)

### Security

- Context isolated both the main and the settings window, and removed `@electron/remote` entirely. Privileged actions (dialogs, notifications, album art, theme listing/uploads, tray-icon checks, external links) now go through a small IPC bridge instead of running directly in the page.
  - Disabling the "skip" sandbox option in the settings **will** sandbox the entire app; if your system isn't set up properly it won't launch anymore.
- Themes can no longer be used to read arbitrary files: theme paths are validated and confined to the themes directory.

### Themes

- Added the "Aura Dracula Spirit Soft" theme.

## [7.0.1]

- Added correct version info into about section

## [7.0.0]

### Breaking changes

- **MPRIS `PropertiesChanged` is no longer emitted on every poll tick.**
  - Previously the full metadata object was reassigned on every ~500 ms polling cycle, which caused `org.freedesktop.DBus.Properties.PropertiesChanged` to fire continuously. The signal is now only emitted when the actual track changes (title / artists / album / trackId / artUrl / duration).
  - `currentInSeconds` (and the derived `current` clock string) are explicitly excluded from the metadata-change key. The current playback position is still served live to MPRIS clients via `org.mpris.MediaPlayer2.Player.Position` (`getPosition()` returns the in-memory `currentPosition` in microseconds), but consumers that were listening for `PropertiesChanged` to detect position updates will need to poll `Position` directly (which is the spec-correct behaviour anyway).
  - **Custom `custom:*` MPRIS tags no longer live-update between track changes.** Because the entire metadata object (including the flattened `custom:*` fields derived from `MediaInfo`) is only re-published when the track-change key changes, any custom field that varies _within_ a single track (e.g. `custom:status`, `custom:current`, `custom:currentInSeconds`, `custom:player.shuffle`, …) will keep the value it had at the moment the track started. If you depend on one of these fields updating mid-track, read the canonical MPRIS property instead (`PlaybackStatus`, `Position`, `Shuffle`, `LoopStatus`, `Volume`) — those are still updated on every poll.

### Fixes

- **Memory leak in MPRIS service** (root cause of the ~2 GB/hr leak reported in the wild): metadata is no longer reassigned on every poll, eliminating the continuous allocation of D-Bus message objects in the `dbus-next` write buffer.
- **Memory leak in theming**: `injectThemeCss` now removes previously injected CSS via `webContents.removeInsertedCSS` before re-injecting. Inserted CSS keys are tracked per `WebContents` in a `WeakMap` so they are released when the web contents go away. Previously every theme reload (and every navigation that re-injected CSS) accumulated style sheets indefinitely.
- **Memory leak in Discord RPC**: presence updates are now deduplicated via a content-based key (everything except `startTimestamp` / `endTimestamp`). Identical activity payloads no longer round-trip to the Discord IPC socket on every poll. `unRPC` resets the dedupe key so a fresh connection re-publishes immediately.
- **Settings window not opening on Wayland + Nvidia (RPM/DEB)**: removed the `--use-angle` flag from `executableArgs`, which caused a SEGV in the zygote process on systems with `libnvidia-egl-wayland2`. ([#907](https://github.com/Mastermindzh/tidal-hifi/pull/907) by [@rex2630](https://github.com/rex2630), fixes [#883](https://github.com/Mastermindzh/tidal-hifi/issues/883))

### Updates

- Windows artifacts (`.msi`) are now built and attached to GitHub releases.
- API: the current track now exposes an `audioQuality` block (Tidal quality tier, plus bit depth / sample rate / codec when the Redux controller is active) on `GET /current`, and a dedicated `GET /current/audio-quality` endpoint. ([#899](https://github.com/Mastermindzh/tidal-hifi/issues/899))
  - Example:

    ```json
    "audioQuality": {
      "quality": "HI_RES_LOSSLESS",
      "badgeText": "24-bit 96kHz",
      "bitDepth": 24,
      "sampleRate": 96000,
      "codec": "FLAC"
    },
    ```

- Auto-skip tracks by title keyword: a new "Skip tracks automatically" toggle lets you list keywords (e.g. `live`, `remix`) and any track whose title contains one (case-insensitive substring match) is skipped. Mirrors the existing "Skip artists automatically" feature, including REST endpoints under `/settings/skipped-tracks` (`GET`/`POST`/`POST .../delete`/`POST .../current`/`DELETE .../current`). ([#685](https://github.com/Mastermindzh/tidal-hifi/issues/685))

## [6.3.1 - Mavy]

### Fixed

- Fixed "Quit" from tray menu not working when "close to tray" is enabled
- Fixed Alt key not toggling the menu bar (workaround for Electron < 34.8.1 regression with hotkeys-js)
- App now autodetects which UI Tidal is using and change its dom detection based on it
  - Theming is temporarily heavier (e.g. more css) but supports both versions

## [6.3.0 - Mavy]

This release will be codenamed Mavy in honour of my late niece.

- Optimizations:
  - Improved error handling throughout the app
  - Implemented proper resource handling in all controllers (and forced a destroy method to be implemented)
  - removed deprecated "request" dependency, handling image download natively now
  - re-added the "quit tidal-hifi" button in settings that attempts to restart the app

- MPRIS:
  - MPRIS is now enabled by default
  - mpris can now represent unsafe values due to sanitization, no longer crashes.
- Theming:
  - default (included) themes should now be loaded in the selection menu
  - Added new themes (Catppuccin, Dracula, Gruvbox, NightOwl, Nord, Solarized Dark)
  - Theme selector now supports duplicate versions of themes between built-in and user directory.

### fixes

- fix: app now quits when minimized in tray mode if you exit from the tray

## [6.2.0]

### Added

- Added configurable sandbox disable flag to fix login white screen issues
  - Defaults to enabled (sandbox disabled) to prevent login issues for new users
  - Applies the `--no-sandbox` Electron flag when enabled

### Changed

- Upgraded to widevine 40.
- Transparency of the window is disabled on Mac to better facilitate the menu bar
  - [pr](https://github.com/Mastermindzh/tidal-hifi/pull/839) by [Ghoelian](https://github.com/Ghoelian)
  - Ghoelian also verified that mac builds are working again so I've re-enabled those too.

### Fixed

- Fixed white screen issue during login process caused by sandbox restrictions
- Improved flag system logging and early Logger initialization

- **TEMP** When playing videos or uploaded songs the mpris integration broke.
  - I have temporarily implemented a workaround that allows it to _restart_ after crashing on songs it does support
  - Mpris breaks on "syscall -> write" which is now logged and can be looked into at a later date.

## [6.1.0]

### Added

- Complete custom hotkey management system
  - Interactive settings interface for customizing all hotkeys
  - Search and filter functionality to quickly find specific hotkeys
  - Individual reset buttons to restore default values per hotkey
  - Visual feedback for key combination editing
  - Conflict detection to prevent duplicate key assignments
  - Clean, minimal UI design with keyboard accessibility

- New Controller, "ReduxController" - Uses internal state to fetch media info and control playback features

### changed

- Added support for setting volume to API & mpris
- Added support for seeking (both absolute and relative) to API & mpris
- Settings panel got a fresh new update thanks to [BlueManCZ](https://github.com/BlueManCZ)
  - Animations added to certain elements to improve user experience
- Migrated from ESLint, Prettier, and Stylelint to Biome for unified code formatting and linting
- Centralized application exit handling with unified `gracefulExit()` function
- Improved design language for the settings page to re-align with Tidal

### dev-changes

- Removed pull-requests release build when targeting master
- Consolidated MPRIS service architecture by merging handler logic into main service
  - This makes the renderer much lighter again
- Reorganized MPRIS utilities from `utility/mpris.ts` to `features/mpris/mprisUtils.ts` for better code organization

## [6.0.1]

### Fixed

- Fixed MPRIS pause command to do nothing if playback is already paused (follows MPRIS specification)
- Fixed single-instance-mode now correctly "showing" the initial window when launching a second tidal-hifi on all DEs

## [6.0.0]

### Breaking Changes

- **Default controller changed to MediaSession Controller**: While this change should not break existing installations (settings are preserved), we've marked this as a breaking change due to the significant shift in the default interaction method with Tidal. If you experience any issues, you can revert to the previous behavior by changing the controller type back to "DOM Controller" in Settings → Advanced → Controller Type.

- **ListenBrainz API URL format change**: The ListenBrainz API setting now requires the full endpoint URL (e.g., `https://api.listenbrainz.org/1/submit-listens`) instead of just the base URL. While existing users with the default URL will be automatically migrated, users with custom ListenBrainz instances will need to update their API URL manually to include the full `/1/submit-listens` endpoint path.

### Added

- Added [TidalControllers](./docs/tidal-controllers.md)
  - Changed default implementation to `mediaSessionController`
- Implemented a min of 100ms and max of 60000ms on polling intervals
- Switched primary URL from [https://listen.tidal.com](https://listen.tidal.com) to [https://tidal.com](https://tidal.com)
- added `albumArt` key to the API
  - Tidal Hi-Fi now downloads the best quality album art to use in notifications/api/etc
- Option to reset zoom to 100% from settings -> Theming
- Added `/health` endpoint to the API for health checks and monitoring
- Root API endpoint (`/`) now redirects to `/docs` for immediate access to interactive documentation
- Added "Start Minimized" option in Settings → Theming to hide the main window on startup
- Ability to use transparent themes.
- Added option to disable alt key menu bar activation in Settings → General → UI
- Added option to customize the user agent
- Enabled middle click autoscroll behaviour
- Added [custom scrobbler setup guide](./docs/custom-scrobbler.md) for configuring multi-scrobbler as a proxy to scrobble to multiple services simultaneously

### Fixed

- Fixed ListenBrainz scrobbling to follow official guidelines - now sends "playing_now" when tracks start and "single" (scrobble) after half duration or 4 minutes, whichever is sooner. This properly handles looped tracks, replays, and any listening scenario ([#528](https://github.com/Mastermindzh/tidal-hifi/issues/528))
- Added album information to ListenBrainz scrobbles for better metadata accuracy
- Simplified ListenBrainz implementation by removing legacy cross-track dependencies and oldData storage

- pressing delete no longer searches for "Delete" in the song search
  - Now matches tidal.com -> does nothing

- major revamp of listenbrainz code to support custom listenbrainz instances
  - **breaking**: the url in settings now NEEDS to be the full url we post to, Tidal Hi-Fi won't append anything
    - A migration is made to do this automatically if the old **default** URL is detected in settings.
  - main (electron) code now handles listenbrainz instead of the preload (renderer) process.

### removed

- Removed non-functioning hotkeys

### updated

- Moved to Electron 39.2.4

### fixes

fixes [#779](https://github.com/Mastermindzh/tidal-hifi/issues/779)
fixes [#768](https://github.com/Mastermindzh/tidal-hifi/issues/768)
fixes [#717](https://github.com/Mastermindzh/tidal-hifi/issues/717)
fixes [#505](https://github.com/Mastermindzh/tidal-hifi/issues/505)
fixes [#712](https://github.com/Mastermindzh/tidal-hifi/issues/712)
fixes [#750](https://github.com/Mastermindzh/tidal-hifi/issues/750)
fixes [#563](https://github.com/Mastermindzh/tidal-hifi/issues/563)
fixes [#385](https://github.com/Mastermindzh/tidal-hifi/issues/385)
fixes [#443](https://github.com/Mastermindzh/tidal-hifi/issues/443)
fixes [#772](https://github.com/Mastermindzh/tidal-hifi/issues/772)
fixes [#438](https://github.com/Mastermindzh/tidal-hifi/issues/438)
fixes [#529](https://github.com/Mastermindzh/tidal-hifi/issues/529)
fixes [#309](https://github.com/Mastermindzh/tidal-hifi/issues/309)
fixes [#465](https://github.com/Mastermindzh/tidal-hifi/issues/465)
fixes [#433](https://github.com/Mastermindzh/tidal-hifi/issues/433)
fixes [#528](https://github.com/Mastermindzh/tidal-hifi/issues/528)
fixes [#769](https://github.com/Mastermindzh/tidal-hifi/issues/769)
fixes [#513](https://github.com/Mastermindzh/tidal-hifi/issues/513)
fixes [#767](https://github.com/Mastermindzh/tidal-hifi/issues/767)
fixes [#601](https://github.com/Mastermindzh/tidal-hifi/issues/601)
fixes [#496](https://github.com/Mastermindzh/tidal-hifi/issues/496)

## [5.20.1]

- Updated electron to 37.2.5

## [5.20.0]

- Removes the `--enable-features=UseOzonePlatform` flag, as the Ozone platform has been the default on Linux since Electron 28 and this flag is no longer necessary.
- Adds the `--enable-wayland-ime` flag to enable Input Method Editor (IME) support in Wayland environments, improving the input experience for CJK and other users.
- Updated various dependencies
- Updated Electron to 37, potentially fixing [#580](https://github.com/Mastermindzh/tidal-hifi/issues/580)

## [5.19.0]

- Fixed the issue where media updates would cease to work after album names can't be found
  - Will simply report an empty string when it can't find the album
- Updated various dependencies

## [5.18.2]

- Reverted to sass 1.79.4 to fix `Nix` builds
- Changed electron-builder.base.yml to now generate the correct .desktop entries again
  - Should fix flatpak build

## [5.18.1]

- Fixed the login bug
- Upgraded electron to 35.1.1
- Added Widevine/CDM info to startup
- delayed remote electron initializer

## [5.18.0]

- [Dianoga](https://github.com/Dianoga) fixed the duration selector, restoring mpris & partial API data.
  - PR: #554
- Added `xesam:url` property to mpris metadata fixes [#506](https://github.com/Mastermindzh/tidal-hifi/issues/506)

## [5.17.0]

- Added an option to disable the dynamic title and set it to a static one, [#491](https://github.com/Mastermindzh/tidal-hifi/pull/491)
- Discord integration now says "Listening to" instead of "playing" [#488](https://github.com/Mastermindzh/tidal-hifi/pull/488) && [#454](https://github.com/Mastermindzh/tidal-hifi/pull/454)
- Fixed several element names in the dom scraper
- Removed the Songwhip (they shut down) integration and replaced it with TIDAL's universal link system

## [5.16.0]

- Fix issue #449 Discord RPC stuck on "Browsing Tidal".
- Fix issue #448 Add option to disable the discord rpc idle text
- Notifications are now send at the end of the update process, allowing other events to happen sooner.

## [5.15.0]

- Added all missing swagger/openApi info with the help of [Times-Z](https://github.com/Times-Z)
- Updated most dependency versions

  - This includes Electron 31!

- Added a channel selector so we can now use Tidal's staging environment directly from the app
  - implements [#437](https://github.com/Mastermindzh/tidal-hifi/issues/437)

## [5.14.1]

- Fixed `getAlbumName` not finding album name whilst on queue page
- Added all mediaInfo to mpris interface using the `custom:` prefix

## [5.14]

- Simplified `MediaInfo` & `Options` types
- Added `playingFrom` information to the info API
  - also changed the way we update Album info since Playing From now shows the correct Album.
- API now allows you to set the `hostname` so you can control who can interact with the API.
- Reworked swagger generation hotfix to properly generate `swagger.json` during the compile step
  - Might switch to tsoa in the future, idk yet.
- Added [Tidal Magazine](https://tidal.com/magazine/) integration (in the menubar or use `Ctrl + M`)

## [5.13.1]

- removed Swagger generation step in favor of pre-generated file.
  - This also fixes the API issue [#409](https://github.com/Mastermindzh/tidal-hifi/issues/409)
  - This also stops TIDAL-hifi from scanning your entire home directory... the glob was very broad apparently.

## [5.13.0]

- Fixed [#403](https://github.com/Mastermindzh/tidal-hifi/issues/403) "cannot read shuffle of undefined" error
- Added an API to add & delete entries from the skippedArtists list in the settings. fixes [#405](https://github.com/Mastermindzh/tidal-hifi/issues/405)
  - `GET /settings/skipped-artists` -> get list of skipped artists
  - `POST /settings/skipped-artists` -> add to the list of skipped artists
  - `POST /settings/skipped-artists/delete` -> delete from the list of skipped artists
  - `POST /settings/skipped-artists/current` -> skip the current artist
  - `DELETE /settings/skipped-artists/current` -> delete the current artist from the skip list
  - Added Swagger documentation to the new endpoints:
    ![picture of swagger documentation](./docs/images/swagger.png)
- CORS support added by [Mjokfox](https://github.com/Mjokfox)

## [5.12.0]

- Added Shuffle and Repeat state to API response - By [ThatGravyBoat](https://github.com/ThatGravyBoat)

## [5.11.0]

- Re-implemented the API, added support for duration/current in seconds & shuffle+repeat
  - made the original API "legacy" (still works the same)
  - Now using the correct HTTP verb for all new endpoints
- Implemented TIDAL's universal links. All links are now universal.
- Custom `tidal://` protocol fixed - By [TheRockYT](https://github.com/TheRockYT)
- Global media shortcuts removed since TIDAL includes them by default - By [TheRockYT](https://github.com/TheRockYT)

- Fixes
  - [#390](https://github.com/Mastermindzh/tidal-hifi/issues/390)
  - [#376](https://github.com/Mastermindzh/tidal-hifi/issues/376)
  - [#383](https://github.com/Mastermindzh/tidal-hifi/issues/383)
  - [#393](https://github.com/Mastermindzh/tidal-hifi/issues/393)

## [5.10.0]

- TIDAL will now close the previous notification if a new one is sent whilst the old is still visible. [#364](https://github.com/Mastermindzh/tidal-hifi/pull/364)
- Updated developer documentation to get started in README [#365](https://github.com/Mastermindzh/tidal-hifi/pull/365)
- Links in the about window now open in the user's default browser. fixes [#360](https://github.com/Mastermindzh/tidal-hifi/issues/360)
- Refactored "nowPlaying" code to always display the current state, even when the built-in UI is updated.
  - fixes [#351](https://github.com/Mastermindzh/tidal-hifi/issues/351)
  - fixes [#356](https://github.com/Mastermindzh/tidal-hifi/issues/356)
  - fixes [#370](https://github.com/Mastermindzh/tidal-hifi/issues/370)
- Reverted to using old icon syntax with icons in the build directory. fixes [#350](https://github.com/Mastermindzh/tidal-hifi/issues/350)
- Enabled wayland platform flags by default when launching through .desktop file
  - fixes [#273](https://github.com/Mastermindzh/tidal-hifi/issues/273)
  - fixes [#347](https://github.com/Mastermindzh/tidal-hifi/issues/347)

## [5.9.0]

- More Discord options:
  - Added the ability to hide the current song from the discord activity and display a custom text instead
  - Added the ability to customize the text that is shown when no song is playing
  - Discord now reacts to pausing/unpausing events
- Refactored media info updates so it only updates the required info, fixes #342, #306
- Added 5.9.0 logs/versions/migrations

### Fixed

- Fixed chromium mediaSession instance showing up. fixes #338 #198
- Set a new icon, should fix #302
- Made sure settingsWindow exists before operating on it. fixes #344

## [5.8.0]

- Updated Electron to 28.1.1 (fixes [325](https://github.com/Mastermindzh/tidal-hifi/issues/325))
- Updated dependencies to latest

  - added theme files to stylelint ignore
  - fixed other stylelint errors

- Added functionality to favorite a song (fixes [#323](https://github.com/Mastermindzh/tidal-hifi/issues/323))

  - Added a hotkey to favorite ("Add to collection") songs: Control+a
  - Added the "favorite" field in the `mediaInfo` and the API `/current` endpoint
  - Added an endpoint to toggle favoriting a song: `http://localhost:47836/favorite/toggle`

- Fixed wrong "end time stamp" for currently playing song (fixes [#282](https://github.com/Mastermindzh/tidal-hifi/issues/282))
  - Affected the API + all integrations
  - As requested we also added toggle to sync the timestamps to Discord (default = true)

## [5.7.1]

- Fixed mpris not being set up correctly due to capitalization of the instance name.

## [5.7.0]

- Renamed app to TIDAL Hi-Fi.
- Made sure all windows run with the same web preferences set (compared to main app).
  - Fixes the last.fm bug.
- Added settings to customize the Discord rich presence information
  - Discord settings are now also collapsible like the ListenBrainz ones are
- Restyled settings menu to include version number and useful links on the about page
  ![The new about page](./docs/images/new-about.png)
- The ListenBrainz integration has been extended with a configurable (5 seconds by default) delay in song reporting so that it doesn't spam the API when you are cycling through songs.
- Custom CSS now also applies to settings window
  ![Tokyo Night theme on settings window](./docs/images/customcss-menu.png)

## [5.6.0]

- Added support for Wayland (on by default) fixes [#262](https://github.com/Mastermindzh/tidal-hifi/issues/262) and [#157](https://github.com/Mastermindzh/tidal-hifi/issues/157)
- Made it clear in the readme that this TIDAL Hi-Fi client supports High & Max audio settings. fixes [#261](https://github.com/Mastermindzh/tidal-hifi/issues/261)
- Added app suspension inhibitors when music is playing. fixes [#257](https://github.com/Mastermindzh/tidal-hifi/issues/257)
- Fixed bug with theme files from user directory trying to load: "an error occurred reading the theme file"
- Fixed: config flags not being set correctly
- [DEV]:
  - Logger is now static and will automatically call either ipcRenderer or ipcMain

## 5.5.0

- ListenBrainz integration added (thanks @Mar0xy)

## 5.4.0

- Removed Windows builds (from publishes) as they don't work anymore.
- Added [Songwhip](https://songwhip.com/) integration
- Fixed bug with several hotkeys not working due to Tidal's HTML/css changes
- [DEV]:
  - added a logger to log into STDout
  - added "watchStart" which will automatically restart electron when it detects a source code change
  - added "listen.tidal.com-parsing-scripts" folder with a script to verify whether all elements (in the main preload.ts) are present on the page

## 5.3.0

- SPKChaosPhoenix updated the beautiful Tokyo Night theme:

![tidal with the tokyo night theme applied](./docs/images/tokyo-night.png)

## 5.2.0

- moved from Javascript to Typescript for all files

  - use `npm run watch` to watch for changes & recompile typescript and sass files

- Added support for theming the application
- Added drone build file use `drone exec` or drone.ci to build it

## 5.1.0

### New features

- Added proper updates through the MediaSession API
- You can now add custom CSS in the "advanced" settings tab
- You can now configure the updateFrequency in the settings window
  - Default value is set to 500 and will overwrite the hardcoded value of 100

### Fixes

- Any songs **including** an artist listed in the `skipped artists` setting will now be skipped even if the song is a collaboration.
- Linux desktop icons have been fixed. See [#222](https://github.com/Mastermindzh/tidal-hifi/pull/222) for details.

## 5.0.0

- Replaced "muting artists" with a full implementation of an Adblock mechanism

  > Disabled audio & visual ads, unlocked lyrics, suggested track, track info, unlimited skips thanks to uBlockOrigin custom filters ([source](https://github.com/uBlockOrigin/uAssets/issues/17495))

- @thanasistrisp updated Electron to 24.1.2 and fixed the tray bug :)

## 4.4.0

- Updated shortcut hint on the menubar to reflect the new `ctrl+=` shortcut.
- Reverted icon path to `icon.png` instead of the hardcoded linux path.
- Add support to autoHide the menubar and showing it with the `alt` key.
- Move the quit command from the system sub-menu to the main menu
- Added single click focus/show on the tray icon
  - Doesn't work on all platforms. Nothing I can do about that unfortunately!
- Added a list of artists to automatically skip.
  - I don't like the vast majority of dutch music so I added one of them to my list to test: [./docs/no-dutch-music.mp4](./docs/no-dutch-music.mp4)

## 4.3.1

- fix: App always requests a default-url-handler-scheme change on start

## 4.3.0

- Added a setting to disable background throttling ([docs](https://www.electronjs.org/docs/latest/api/browser-window))

## 4.2.0

- New settings window by BlueManCZ
- Fixed the desktop files in electron-builder
  - icon is set to new static path based on Arch/Debian
  - Name has changed to TIDAL Hi-Fi

## 4.1.2

- Changed the category of the desktop file to AudioVideo
- Changed desktop file name to "TIDAL Hi-Fi"

## 4.1.1

- Fixed `cannot read property of undefined` error because of not passing mainWindow around.
- vincens2005, fixed inconsistent auto muting

## 4.1.0

- Added `tidal://` protocol support
- Switched icon strategies to fix bugs with icons
- Fixed tray icon bugs
  - Menu now shows in KDE as well
  - Toggle window is supported from tray icon
  - regular click is still ignored, see [this issue](https://github.com/electron/electron/issues/6773)
- Fixed about tab not showing
- Fixed playback, mpris and API issues

## 4.0.1

- Updated build config to make use of a base file that doesn't build anything.
  - This fixes the issue of unwanted extra build targets that were introduced with the electron-builder update

## 4.0.0

- Updated to Electron 19.0.5

## 3.1.1

- Media update timeout set to 500 instead of 200
- Updated property name for duration because of a tidal update
- flag for "disable hardware media keys" now working again

## 3.1.0

- Added a separate advanced options settings panel with flags
  - Added gpu-rasterization flag
- config setting `disableHardwareMediaKeys` moved to `flags.disableHardwareMediaKeys`, it will be migrated automatically

## 3.0.0

- Updated to Electron 15
- Fixed the develop "build-unpacked" command
- Added setting to disable multiple TIDAL Hi-Fi windows (defaults to true)
- Added setting to disable HardwareMediaKeyHandling (defaults to false)

## 2.8.2

- Updated dependencies
- Downgraded packaged version of electron to 8.5.2, doesn't seem to like a newer build
- Fixed the annoying (and useless) terminal warning about `allowRendererProcessReuse`

## 2.8.1

- Mar0xy fixed some build issues (thanks!)
- vincens2005 fixed the quit button in the menubar

## 2.8.0

- Added the ability to mute artists automatically
- Added better error handling for discord rpc

## 2.7.2

- Disabled sandboxing to fix a display compositor issue on Linux.

## 2.7.1

- Fixed bug: Triggering full screen from the Tidal web app would cause the menubar to be visible even if it was disabled in the settings

## 2.7.0

- Switched to the native Notifier (removed node-notifier)
- Album art now also has a name, based on [best effort](https://github.com/Mastermindzh/tidal-hifi/pull/88#pullrequestreview-840814847)

## 2.6.0

- Add album images to media info and discord

## 2.5.0

- Notify-send now correctly shows "Tidal Hi-Fi" as the program name
- Updated dependencies (including electron itself)

### known issues

- Requires older version of nodejs due to electron-builder (use lts/gallium)

### builds

updated to nodejs 16 in actions

## 2.4.0

- Added more MPRIS settings
- Added instruction for rescrobbler to get last.fm working without sandbox mode

## 2.3.0

- Added a setting to minimize to tray on app close (off by default)
- Added the main menu to the tray icon

## 2.2.1

- artists is now gotten specifically from the footer. This fixes the [unknown artists bug](https://github.com/Mastermindzh/tidal-hifi/issues/45).
- the discord module will check whether the artists is empty and if so substitute it with a default message. This is to prevent sending an empty state to Discord (which it doesn't support). fixes [#45](https://github.com/Mastermindzh/tidal-hifi/issues/54)

### removed arch build details from source control

moved to: [https://github.com/Mastermindzh/tidal-hifi-aur](https://github.com/Mastermindzh/tidal-hifi-aur)

## 2.2.0

- The discord integration now adds a time remaining field based on the song duration
- All fields (current, remaining, and url are also available in the API\*)
- the artist field is now correctly identified

\* current time only updates on play/pause.

## 2.1.1

- The discord integration now doesn't send an update every 15 seconds it sends an update whenever the media info changes
- consolidated updating the media info changes with the status changes into a single global event

## 2.1.0

- [Mar0xy](https://github.com/Mar0xy) added Discord integration.
- Several versions have been bumped to fix vulnerabilities

## 2.0.0

### Breaking changes

- Changed settings hotkey from "ctrl+/" to "ctrl+=" to avoid a conflict with the default Tidal hotkeys

## Other changes

- Added a setting to disable custom hotkeys
- Fixed the bug that the previous song hotkey would register 3 times. (Twice due to a duplicate block of code + once from the default tidal hotkey)

## 1.3.0

-- re-enabled MPRIS-service wit the electron downloader fixes

## 1.2.0

- Added the ability to disable the tray icon

## 1.1.1

Bugfixes:

- Arch AUR install failed before, it is fixed now by using the included build scripts

## 1.1.0

- updated to electron 8.0.0
- Added a beta-version of the MPRIS service

- Bugfixes:
  - icon on gnome not showing in launcher
  - app not remembering size on startup
