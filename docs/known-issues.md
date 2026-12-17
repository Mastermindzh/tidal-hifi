# Known Issues

This document lists known bugs and issues with Tidal Hi-Fi along with workarounds where available.

## Table of Contents

<!-- toc -->

- [Known Issues](#known-issues)
  - [Table of Contents](#table-of-contents)
  - [Adblock taking +- 2 minutes to start](#adblock-taking---2-minutes-to-start)
  - [Disable-sandboxing](#disable-sandboxing)
  - [White/Gray screen on login/launch](#whitegray-screen-on-loginlaunch)
    - [Advanced setting](#advanced-setting)
  - [Subscribe button showing and/or account details not working](#subscribe-button-showing-andor-account-details-not-working)
    - [2-minute (~110 second) startup delay](#2-minute-110-second-startup-delay)
  - [DRM not working on Windows (error S6007)](#drm-not-working-on-windows-error-s6007)
  - [macOS refuses to open the app ("Not Opened" or "damaged")](#macos-refuses-to-open-the-app-not-opened-or-damaged)
  - [Discord RPC not working with native Discord/Vesktop and Flatpak TIDAL Hi-Fi](#discord-rpc-not-working-with-native-discordvesktop-and-flatpak-tidal-hi-fi)
  - [Discord RPC not working between Flatpaks (TIDAL Hi-Fi + Discord/Vesktop)](#discord-rpc-not-working-between-flatpaks-tidal-hi-fi--discordvesktop)
  - [Volume resets on restart](#volume-resets-on-restart)
  - [Desktop freezes on track change (GNOME, MPRIS)](#desktop-freezes-on-track-change-gnome-mpris)
  - [Audio quality](#audio-quality)

<!-- tocstop -->

## Adblock taking +- 2 minutes to start

Due to changes with Tidal's ad serving the app will now timeout for 2 minutes on startup due to our URL filtering setup.
To fix this turn off adblock:

- open `~/.config/tidal-hifi/config.json` and replace `"adBlock": true` with `"adBlock": false`
- or run `sed -i -e 's/\"adBlock\"\:\ true/\"adBlock\"\:\ false/g' ~/.config/tidal-hifi/config.json`

## Disable-sandboxing

> Since the latest release the desktop entries (app menu shortcuts) installed by the deb, rpm, pacman, snap and AUR packages already start TIDAL Hi-Fi with `--no-sandbox`. You still need to pass it yourself when starting `tidal-hifi` from a terminal, running an AppImage or tar.gz directly, or using a custom launcher. Conversely, if you _want_ the sandbox enabled, remove `--no-sandbox` from your own copy of the `.desktop` entry.

Various issues can be solved by disabling the sandbox, to do so simply pass `--no-sandbox` to `tidal-hifi`.
You are disabling [some security concerns](https://www.electronjs.org/docs/latest/tutorial/sandbox), you should be aware of that.

## White/Gray screen on login/launch

Some users may experience a white or gray screen when launching Tidal Hi-Fi or during the login process. This is caused by Chromium's sandbox: on Linux (especially Wayland) the renderer can crash on a broken `/dev/shm` or a missing setuid sandbox helper.

The packaged desktop entries now start with `--no-sandbox` by default, so this should no longer happen when launching from your app menu. If you still hit it (for example when starting from a terminal or running an AppImage directly), run Tidal Hi-Fi with the `--no-sandbox` flag:

```bash
tidal-hifi --no-sandbox
```

For different installation methods:

- **AppImage**: `./tidal-hifi-*.AppImage --no-sandbox`
- **Flatpak**: `flatpak run com.mastermindzh.tidal-hifi --no-sandbox`
- **From source**: `npm start` (the `start` script already passes `--no-sandbox`)

### Advanced setting

Under "Advanced" in the settings menu you'll find a section to toggle flags, there you can also toggle the sandbox flag.
The default value of this flag is "true", which disables the renderer sandbox for the player, settings, and login windows. Restart the app after changing it.

This setting does not disable Chromium's sandbox globally. If a sandbox-related startup issue persists, launch with `--no-sandbox` as shown above. Global sandbox switches must be supplied at launch: applying them from JavaScript after Linux's zygote processes have started can cause child-process crashes, including misleading `/dev/shm` permission errors.

![The flag as shown in the settings window](./images/disable-sandbox.png)

## Subscribe button showing and/or account details not working

If you see a "Subscribe" button or notice that account-related features aren't working properly, this is likely due to the built-in ad blocker being too aggressive.

**Cause**: Tidal hosts account management and advertisements on the same domain, so the ad blocker may inadvertently block account-related functionality.
**Fix**: Temporarily disable the ad blocker in the app:

1. Open Tidal Hi-Fi settings (`Ctrl + =`)
2. Navigate to the "Integrations" tab
3. Disable the ad blocker
4. Refresh the page or restart the app
5. Complete your account-related tasks
6. Re-enable the ad blocker if desired

### 2-minute (~110 second) startup delay

> **Note**: Adblock blocks the `/users/<id>/...` requests (favorites, clients, subscription) at the network level. Tidal now awaits those requests before rendering, so blocking them stalled startup for ~110 seconds (issue #973).

## DRM not working on Windows (error S6007)

On Windows and macOS, TIDAL's DRM (Widevine) expects the app to carry a production [VMP signature](https://github.com/castlabs/electron-releases/wiki/VMP). Without one, playback stops with error `S6007` shortly after a track starts.

The Windows and macOS release builds are signed through [castlabs EVS](https://github.com/castlabs/electron-releases/wiki/EVS) by the release workflow. If you still run into this error:

- **On a release build**: update to the latest release, older releases are not signed.
- **On a build you made yourself**: local builds are not signed. To sign one you need your own (free) EVS account: install the EVS client, log in with `python3 -m castlabs_evs.account reauth` and build with `ENABLE_EVS_SIGNING=true`.

## macOS refuses to open the app ("Not Opened" or "damaged")

TIDAL Hi-Fi is not notarized by Apple (that requires a paid Apple Developer account), so macOS blocks the first launch of a downloaded build. Which dialog you get depends on the release:

- **"tidal-hifi" Not Opened**, "Apple could not verify "tidal-hifi" is free of malware": click **Done**, open **System Settings → Privacy & Security**, scroll down to **Security** and click **Open Anyway**. macOS only offers that button for a while after the blocked launch. Or use the command below.
- **"tidal-hifi" is damaged and can't be opened**: shown for releases that are not code signed at all, such as 9.0.1. This dialog has no way past it, use the command below.

### command to fix

```bash
xattr -dr com.apple.quarantine /Applications/tidal-hifi.app
```

## Discord RPC not working with native Discord/Vesktop and Flatpak TIDAL Hi-Fi

If you run TIDAL Hi-Fi as a Flatpak and Discord (or Vesktop) as a native application, Discord RPC can't reach the native Discord socket because of Flatpak sandboxing.

> Older versions of this document suggested poking a hole in the sandbox with Flatseal (`xdg-run/discord-ipc-0`). Don't do that, it is unreliable and is not something this project can support.

**Fix**: Install [discord-flatpak-rpc-bridge](https://github.com/Arcitec/discord-flatpak-rpc-bridge), which reliably bridges the native Discord/Vesktop RPC socket into Flatpak applications. It is lightweight and installs with a single command.

1. Enable Discord RPC in Discord/Vesktop (see the [bridge's supported applications](https://github.com/Arcitec/discord-flatpak-rpc-bridge#supported-applications))
2. Enable Discord RPC in TIDAL Hi-Fi: Settings → Integrations → Discord RPC
3. Install the bridge following its [installation instructions](https://github.com/Arcitec/discord-flatpak-rpc-bridge#installation)

See the bridge's [How does it work](https://github.com/Arcitec/discord-flatpak-rpc-bridge#how-does-it-work) section for why this is the only reliable approach.

> Notes: the bridge requires a systemd-based distro, and you must not run a Flatpak-based Discord client at the same time (it would conflict with the same socket paths). It installs a system-wide service via `install.sh`, so review the script first as you would with any third-party installer.

## Discord RPC not working between Flatpaks (TIDAL Hi-Fi + Discord/Vesktop)

If both TIDAL Hi-Fi and Discord/Vesktop are running as Flatpaks, they cannot communicate directly due to sandboxing.

**Fix**: Create symlinks and grant filesystem permissions:

1. **Create symlinks for Vesktop**:

   ```bash
   ln -sf $XDG_RUNTIME_DIR/{.flatpak/dev.vencord.Vesktop/xdg-run,}/discord-ipc-0
   ln -sf $XDG_RUNTIME_DIR/{.flatpak/dev.vencord.Vesktop/xdg-run,app/com.discordapp.Discord}/discord-ipc-0
   ```

2. **Grant filesystem permission**:

   ```bash
   flatpak override --user --filesystem=xdg-run/.flatpak/dev.vencord.Vesktop:create com.mastermindzh.tidal-hifi
   ```

This creates the necessary communication bridges between the sandboxed applications.

## Volume resets on restart

Some users notice their volume resets to a specific level (e.g. ~48%) when restarting the app. This is not a bug in Tidal Hi-Fi — it is caused by Tidal's built-in **volume normalization** feature, which adjusts playback volume to a consistent level across tracks.

**Fix**: Disable volume normalization in Tidal's own settings:

1. Click your profile picture (top right)
2. Go to **Settings**
3. Turn off **Normalize volume**

## Desktop freezes on track change (GNOME, MPRIS)

On some desktops (e.g. GNOME Shell) the whole desktop freezes for a second or more on every track change or play/pause while MPRIS is enabled. GNOME Shell loads the remote album art image published over MPRIS on its main thread (#1029).

**Fix**: enable **Local MPRIS album art** in Settings > Advanced, which publishes the already downloaded album art instead.

## Audio quality

For details on enabling 192kHz output in TIDAL Hi-Fi and configuring PipeWire on Linux, see the **[Audio Quality & PipeWire Setup guide](./audio-quality.md)**.
