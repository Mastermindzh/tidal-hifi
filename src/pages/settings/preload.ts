import { ipcRenderer } from "electron";

import { settingsBridgeChannels } from "../../constants/bridge";
import { globalEvents } from "../../constants/globalEvents";
import { settings } from "../../constants/settings";
import { SUPPORTED_TRAY_ICON_EXTENSIONS } from "../../constants/trayIcon";
import { Logger } from "../../features/logger";
import { settingsStore } from "../../scripts/settingsStore";
import { initializeHotkeys } from "./hotkeys";
import { cssFilter, getOptions, getOptionsHeader } from "./theming";

interface ThemeList {
  builtIn: string[];
  user: string[];
}

// All switches on the settings screen that show additional options based on their state
const switchesWithSettings = {
  tray: {
    switch: "trayIcon",
    classToHide: "tray__options",
    settingsKey: settings.trayIcon,
  },
  api: {
    switch: "apiCheckbox",
    classToHide: "api__options",
    settingsKey: settings.api,
  },
  listenBrainz: {
    switch: "enableListenBrainz",
    classToHide: "listenbrainz__options",
    settingsKey: settings.ListenBrainz.enabled,
  },
  discord: {
    switch: "enableDiscord",
    classToHide: "discord_options",
    settingsKey: settings.enableDiscord,
  },
  discord_show_song: {
    switch: "discord_show_song",
    classToHide: "discord_show_song_options",
    settingsKey: settings.discord.showSong,
  },
  hotkeys: {
    switch: "enableCustomHotkeys",
    classToHide: "hotkeys__options",
    settingsKey: settings.enableCustomHotkeys,
  },
};

let adBlock: HTMLInputElement,
  api: HTMLInputElement,
  audioOutputSampleRate: HTMLInputElement,
  channel: HTMLSelectElement,
  customCSS: HTMLInputElement,
  disableAltMenuBar: HTMLInputElement,
  disableBackgroundThrottle: HTMLInputElement,
  disableHardwareMediaKeys: HTMLInputElement,
  disableSandbox: HTMLInputElement,
  enableCustomHotkeys: HTMLInputElement,
  enableDiscord: HTMLInputElement,
  hideScrollbars: HTMLInputElement,
  openExternalLinksInBrowser: HTMLInputElement,
  gpuRasterization: HTMLInputElement,
  hotkeySearch: HTMLInputElement,
  hotkeysList: HTMLElement,
  hostname: HTMLInputElement,
  menuBar: HTMLInputElement,
  minimizeOnClose: HTMLInputElement,
  mpris: HTMLInputElement,
  notifications: HTMLInputElement,
  playBackControl: HTMLInputElement,
  preventSleep: HTMLInputElement,
  port: HTMLInputElement,
  remote: HTMLInputElement,
  remoteUrlPort: HTMLElement,
  singleInstance: HTMLInputElement,
  skipArtists: HTMLInputElement,
  skippedArtists: HTMLInputElement,
  skipTracks: HTMLInputElement,
  skippedTracks: HTMLInputElement,
  startMinimized: HTMLInputElement,
  staticWindowTitle: HTMLInputElement,
  theme: HTMLSelectElement,
  trayIcon: HTMLInputElement,
  trayIconPath: HTMLInputElement,
  updateFrequency: HTMLInputElement,
  windowTransparency: HTMLInputElement,
  showCustomTitlebar: HTMLInputElement,
  enableListenBrainz: HTMLInputElement,
  ListenBrainzAPI: HTMLInputElement,
  ListenBrainzToken: HTMLInputElement,
  listenbrainz_delay: HTMLInputElement,
  enableWaylandSupport: HTMLInputElement,
  discord_details_prefix: HTMLInputElement,
  discord_include_timestamps: HTMLInputElement,
  discord_button_text: HTMLInputElement,
  discord_show_song: HTMLInputElement,
  discord_cycle_status: HTMLInputElement,
  discord_show_idle: HTMLInputElement,
  discord_idle_text: HTMLInputElement,
  discord_using_text: HTMLInputElement,
  userAgent: HTMLInputElement,
  controllerType: HTMLSelectElement,
  notificationImageDownscaling: HTMLInputElement,
  mprisLocalAlbumArt: HTMLInputElement;

async function getThemeFiles() {
  const selectElement = document.getElementById("themesList") as HTMLSelectElement;
  const { builtIn, user }: ThemeList = await ipcRenderer.invoke(settingsBridgeChannels.listThemes);

  let allThemes = [
    getOptionsHeader("Built-in Themes"),
    new Option("Tidal - Default", "none"),
  ].concat(getOptions(builtIn, "builtin"));

  if (user.length >= 1) {
    allThemes = allThemes
      .concat([getOptionsHeader("User Themes")])
      .concat(getOptions(user, "user"));
  }

  // empty old options
  const oldOptions = document.querySelectorAll("#themesList option");
  oldOptions.forEach((o) => {
    o.remove();
  });

  allThemes.forEach((option) => {
    selectElement.add(option, null);
  });

  // re-apply the stored selection now that the options exist
  selectElement.value = settingsStore.get(settings.theme);
}

function handleFileUploads() {
  const fileMessage = document.getElementById("file-message");
  if (!fileMessage) return;
  fileMessage.innerText = "or drag and drop files here";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  document.getElementById("theme-files")?.addEventListener("change", async (e: any) => {
    if (!e.target.files || e.target.files.length === 0) {
      fileMessage.classList.add("hidden");
      return;
    }
    const newThemes = (Array.from(e.target.files) as File[]).filter((f) => cssFilter(f.name));
    if (newThemes.length === 0) {
      fileMessage.innerText = "No valid .css files found in the selected files.";
      fileMessage.classList.remove("hidden");
      return;
    }
    const payload = await Promise.all(
      newThemes.map(async (file) => ({
        name: file.name,
        data: new Uint8Array(await file.arrayBuffer()),
      })),
    );
    await ipcRenderer.invoke(settingsBridgeChannels.uploadThemes, payload);
    Logger.log("uploaded themes", { count: payload.length });
    fileMessage.innerText = `${e.target.files.length} files successfully uploaded`;
    fileMessage.classList.remove("hidden");
    await getThemeFiles();
  });
}

/**
 * hide or unhide an element
 * @param checked
 * @param toggleOptions
 */
function setElementHidden(
  checked: boolean,
  toggleOptions: { switch: string; classToHide: string },
) {
  const element = document.getElementById(toggleOptions.classToHide);
  if (!element) return;

  checked ? element.classList.remove("hidden") : element.classList.add("hidden");
}

/**
 * Validate tray icon path and show feedback
 * @param path the path to validate
 * @param validationElement the element to show validation messages (null if not found)
 * @returns true if valid
 */
function validateTrayIconPath(path: string, validationElement: HTMLElement | null): boolean {
  const trayIconExists = (candidate: string): boolean =>
    ipcRenderer.sendSync(settingsBridgeChannels.trayIconExists, candidate);

  if (!validationElement) {
    // If validation element doesn't exist, still validate but don't show UI feedback
    const trimmedPath = path.trim();
    if (trimmedPath === "" || trimmedPath.toLowerCase() === "default") {
      return true;
    }
    const lowerPath = trimmedPath.toLowerCase();
    const hasValidExtension = SUPPORTED_TRAY_ICON_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
    return hasValidExtension && trayIconExists(trimmedPath);
  }

  const trimmedPath = path.trim();

  // Empty or "default" is valid
  if (trimmedPath === "" || trimmedPath.toLowerCase() === "default") {
    validationElement.style.display = "none";
    return true;
  }

  // Check for supported extensions (SVG not supported)
  const lowerPath = trimmedPath.toLowerCase();
  const hasValidExtension = SUPPORTED_TRAY_ICON_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));

  if (!hasValidExtension) {
    validationElement.textContent =
      "⚠️ Unsupported file format. Use PNG, JPG, JPEG, ICO, BMP, or GIF (SVG not supported).";
    validationElement.style.display = "block";
    return false;
  }

  // Check if file exists
  if (!trayIconExists(trimmedPath)) {
    validationElement.textContent = "⚠️ File not found. Please check the path.";
    validationElement.style.display = "block";
    return false;
  }

  // Valid!
  validationElement.style.display = "none";
  return true;
}

/**
 * Sync the UI forms with the current settings
 */
function refreshSettings() {
  try {
    adBlock.checked = settingsStore.get(settings.adBlock);
    api.checked = settingsStore.get(settings.api);
    audioOutputSampleRate.checked = settingsStore.get(settings.flags.audioOutputSampleRate);
    channel.value = settingsStore.get(settings.advanced.tidalUrl);
    customCSS.value = settingsStore.get<string, string[]>(settings.customCSS).join("\n");
    disableAltMenuBar.checked = settingsStore.get(settings.disableAltMenuBar);
    disableBackgroundThrottle.checked = settingsStore.get(settings.disableBackgroundThrottle);
    disableHardwareMediaKeys.checked = settingsStore.get(settings.flags.disableHardwareMediaKeys);
    disableSandbox.checked = settingsStore.get(settings.flags.disableSandbox);
    enableCustomHotkeys.checked = settingsStore.get(settings.enableCustomHotkeys);
    enableDiscord.checked = settingsStore.get(settings.enableDiscord);
    hideScrollbars.checked = settingsStore.get(settings.hideScrollbars);
    openExternalLinksInBrowser.checked = settingsStore.get(settings.openExternalLinksInBrowser);
    enableWaylandSupport.checked = settingsStore.get(settings.flags.enableWaylandSupport);
    gpuRasterization.checked = settingsStore.get(settings.flags.gpuRasterization);
    hostname.value = settingsStore.get(settings.apiSettings.hostname);
    menuBar.checked = settingsStore.get(settings.menuBar);
    minimizeOnClose.checked = settingsStore.get(settings.minimizeOnClose);
    mpris.checked = settingsStore.get(settings.mpris);
    notifications.checked = settingsStore.get(settings.notifications);
    playBackControl.checked = settingsStore.get(settings.playBackControl);
    port.value = settingsStore.get(settings.apiSettings.port);
    preventSleep.checked = settingsStore.get(settings.preventSleep);
    remote.checked = settingsStore.get(settings.apiSettings.remote);
    remoteUrlPort.textContent = String(settingsStore.get(settings.apiSettings.port));
    singleInstance.checked = settingsStore.get(settings.singleInstance);
    skipArtists.checked = settingsStore.get(settings.skipArtists);
    skippedArtists.value = settingsStore.get<string, string[]>(settings.skippedArtists).join("\n");
    skipTracks.checked = settingsStore.get(settings.skipTracks);
    skippedTracks.value = settingsStore.get<string, string[]>(settings.skippedTracks).join("\n");
    startMinimized.checked = settingsStore.get(settings.startMinimized);
    staticWindowTitle.checked = settingsStore.get(settings.staticWindowTitle);
    theme.value = settingsStore.get(settings.theme);
    trayIcon.checked = settingsStore.get(settings.trayIcon);
    trayIconPath.value = settingsStore.get(settings.trayIconPath) || "";
    windowTransparency.checked = settingsStore.get(settings.windowTransparency);
    showCustomTitlebar.checked = settingsStore.get(settings.showCustomTitlebar);
    // Validate tray icon path on load
    const validationElement = document.getElementById("trayIconPathValidation");
    if (validationElement) {
      validateTrayIconPath(trayIconPath.value, validationElement);
    }

    updateFrequency.value = settingsStore.get(settings.updateFrequency);
    enableListenBrainz.checked = settingsStore.get(settings.ListenBrainz.enabled);
    ListenBrainzAPI.value = settingsStore.get(settings.ListenBrainz.api);
    ListenBrainzToken.value = settingsStore.get(settings.ListenBrainz.token);
    listenbrainz_delay.value = settingsStore.get(settings.ListenBrainz.delay);
    discord_details_prefix.value = settingsStore.get(settings.discord.detailsPrefix);
    discord_include_timestamps.checked = settingsStore.get(settings.discord.includeTimestamps);
    discord_button_text.value = settingsStore.get(settings.discord.buttonText);
    discord_show_song.checked = settingsStore.get(settings.discord.showSong);
    discord_cycle_status.checked = settingsStore.get(settings.discord.cycleStatus);
    discord_show_idle.checked = settingsStore.get(settings.discord.showIdle);
    discord_idle_text.value = settingsStore.get(settings.discord.idleText);
    discord_using_text.value = settingsStore.get(settings.discord.usingText);
    userAgent.value = settingsStore.get(settings.advanced.userAgent);
    controllerType.value = settingsStore.get(settings.advanced.controllerType);
    notificationImageDownscaling.checked = settingsStore.get(
      settings.advanced.notificationImageDownscaling,
    );
    mprisLocalAlbumArt.checked = settingsStore.get(settings.advanced.mprisLocalAlbumArt);

    // initialize hotkeys
    initializeHotkeys(hotkeySearch, hotkeysList);

    // set state of all switches with additional settings
    Object.values(switchesWithSettings).forEach((settingSwitch) => {
      setElementHidden(settingsStore.get(settingSwitch.settingsKey), settingSwitch);
    });
  } catch (error) {
    Logger.log("Refreshing settings failed.", error);
  }
}

/**
 * Open an url in the default browsers
 */
function openExternal(url: string) {
  ipcRenderer.send(settingsBridgeChannels.openExternal, url);
}

/**
 * hide the settings window
 */
function hide() {
  ipcRenderer.send(globalEvents.hideSettings);
}

/**
 * Populate the About section's version link from the running app version so it
 * always matches package.json instead of being hardcoded in the HTML.
 */
function setAppVersion() {
  const versionElement = document.querySelector<HTMLAnchorElement>(".about-section__version");
  if (!versionElement) return;

  const version = ipcRenderer.sendSync(settingsBridgeChannels.getAppVersion) as string;
  if (!version) return;

  versionElement.textContent = version;
  versionElement.href = `https://github.com/Mastermindzh/tidal-hifi/releases/tag/${version}`;
}

/**
 * Bind UI components to functions after DOMContentLoaded
 */
window.addEventListener("DOMContentLoaded", () => {
  function get<T = HTMLInputElement>(id: string): T {
    return document.getElementById(id) as T;
  }

  void getThemeFiles();
  handleFileUploads();
  setAppVersion();

  document.getElementById("close")?.addEventListener("click", hide);
  document.getElementById("restartApp")?.addEventListener("click", () => {
    ipcRenderer.send(globalEvents.restartApp);
  });
  document.getElementById("resetZoom")?.addEventListener("click", () => {
    ipcRenderer.send(globalEvents.resetZoom);
  });
  document.querySelectorAll(".external-link").forEach((elem) => {
    elem.addEventListener("click", (event) => {
      const url = (event.target as HTMLElement).dataset.url;
      if (url) openExternal(url);
    });
  });

  function addInputListener(
    source: HTMLInputElement,
    key: string,
    toggleOptions?: { switch: string; classToHide: string },
  ) {
    source.addEventListener("input", () => {
      if (source.value === "on") {
        settingsStore.set(key, source.checked);
      } else {
        settingsStore.set(key, source.value);
      }

      if (toggleOptions) {
        if (source.value === "on" && source.id === toggleOptions.switch) {
          setElementHidden(source.checked, toggleOptions);
        }
      }
      ipcRenderer.send(globalEvents.storeChanged);
    });
  }

  function addTextAreaListener(source: HTMLInputElement, key: string) {
    source.addEventListener("input", () => {
      settingsStore.set(key, source.value.split("\n"));
      ipcRenderer.send(globalEvents.storeChanged);
    });
  }

  function addSelectListener(source: HTMLSelectElement, key: string) {
    source.addEventListener("change", () => {
      settingsStore.set(key, source.value);
      ipcRenderer.send(globalEvents.storeChanged);
    });
  }

  function addTrayIconPathListener(source: HTMLInputElement, key: string) {
    const validationElement = document.getElementById("trayIconPathValidation");

    source.addEventListener("input", () => {
      const isValid = validateTrayIconPath(source.value, validationElement);
      settingsStore.set(key, source.value);

      // Only send storeChanged if valid to avoid unnecessary reloads
      if (isValid) {
        ipcRenderer.send(globalEvents.storeChanged);
      }
    });

    // Also validate on blur (when user leaves the field)
    source.addEventListener("blur", () => {
      validateTrayIconPath(source.value, validationElement);
    });
  }

  ipcRenderer.on("refreshData", () => {
    refreshSettings();
  });

  ipcRenderer.on("goToTab", (_, tab) => {
    document.getElementById(tab)?.click();
  });

  adBlock = get("adBlock");
  api = get("apiCheckbox");
  audioOutputSampleRate = get("audioOutputSampleRate");
  channel = get<HTMLSelectElement>("channel");
  customCSS = get("customCSS");
  disableAltMenuBar = get("disableAltMenuBar");
  disableBackgroundThrottle = get("disableBackgroundThrottle");
  disableHardwareMediaKeys = get("disableHardwareMediaKeys");
  disableSandbox = get("disableSandbox");
  enableCustomHotkeys = get("enableCustomHotkeys");
  enableDiscord = get("enableDiscord");
  hideScrollbars = get("hideScrollbars");
  openExternalLinksInBrowser = get("openExternalLinksInBrowser");
  enableWaylandSupport = get("enableWaylandSupport");
  gpuRasterization = get("gpuRasterization");
  hotkeySearch = get("hotkey-search");
  hotkeysList = get("hotkeys-list");
  hostname = get("hostname");
  menuBar = get("menuBar");
  minimizeOnClose = get("minimizeOnClose");
  mpris = get("mprisCheckbox");
  notifications = get("notifications");
  playBackControl = get("playBackControl");
  port = get("port");
  preventSleep = get("preventSleep");
  remote = get("remote");
  remoteUrlPort = get("remoteUrlPort");
  theme = get<HTMLSelectElement>("themesList");
  trayIcon = get("trayIcon");
  trayIconPath = get("trayIconPath");
  skipArtists = get("skipArtists");
  skippedArtists = get("skippedArtists");
  skipTracks = get("skipTracks");
  skippedTracks = get("skippedTracks");
  startMinimized = get("startMinimized");
  staticWindowTitle = get("staticWindowTitle");
  singleInstance = get("singleInstance");
  updateFrequency = get("updateFrequency");
  enableListenBrainz = get("enableListenBrainz");
  ListenBrainzAPI = get("ListenBrainzAPI");
  ListenBrainzToken = get("ListenBrainzToken");
  discord_details_prefix = get("discord_details_prefix");
  discord_include_timestamps = get("discord_include_timestamps");
  listenbrainz_delay = get("listenbrainz_delay");
  discord_button_text = get("discord_button_text");
  discord_show_song = get("discord_show_song");
  discord_cycle_status = get("discord_cycle_status");
  discord_show_idle = get("discord_show_idle");
  discord_using_text = get("discord_using_text");
  discord_idle_text = get("discord_idle_text");
  userAgent = get("userAgent");
  controllerType = get<HTMLSelectElement>("controllerType");
  notificationImageDownscaling = get("notificationImageDownscaling");
  mprisLocalAlbumArt = get("mprisLocalAlbumArt");
  windowTransparency = get("windowTransparency");
  showCustomTitlebar = get("showCustomTitlebar");

  refreshSettings();
  addInputListener(adBlock, settings.adBlock);
  addInputListener(api, settings.api, switchesWithSettings.api);
  addInputListener(audioOutputSampleRate, settings.flags.audioOutputSampleRate);
  addSelectListener(channel, settings.advanced.tidalUrl);
  addTextAreaListener(customCSS, settings.customCSS);
  addInputListener(disableAltMenuBar, settings.disableAltMenuBar);
  addInputListener(disableBackgroundThrottle, settings.disableBackgroundThrottle);
  addInputListener(disableHardwareMediaKeys, settings.flags.disableHardwareMediaKeys);
  addInputListener(disableSandbox, settings.flags.disableSandbox);
  addInputListener(enableCustomHotkeys, settings.enableCustomHotkeys, switchesWithSettings.hotkeys);
  addInputListener(enableDiscord, settings.enableDiscord, switchesWithSettings.discord);
  addInputListener(hideScrollbars, settings.hideScrollbars);
  addInputListener(openExternalLinksInBrowser, settings.openExternalLinksInBrowser);
  addInputListener(enableWaylandSupport, settings.flags.enableWaylandSupport);
  addInputListener(gpuRasterization, settings.flags.gpuRasterization);
  addInputListener(hostname, settings.apiSettings.hostname);
  addInputListener(menuBar, settings.menuBar);
  addInputListener(minimizeOnClose, settings.minimizeOnClose);
  addInputListener(mpris, settings.mpris);
  addInputListener(notifications, settings.notifications);
  addInputListener(playBackControl, settings.playBackControl);
  addInputListener(port, settings.apiSettings.port);
  port.addEventListener("input", () => {
    remoteUrlPort.textContent = port.value || "<port>";
  });
  addInputListener(preventSleep, settings.preventSleep);
  addInputListener(remote, settings.apiSettings.remote);
  addInputListener(skipArtists, settings.skipArtists);
  addTextAreaListener(skippedArtists, settings.skippedArtists);
  addInputListener(skipTracks, settings.skipTracks);
  addTextAreaListener(skippedTracks, settings.skippedTracks);
  addInputListener(startMinimized, settings.startMinimized);
  addInputListener(staticWindowTitle, settings.staticWindowTitle);
  addInputListener(singleInstance, settings.singleInstance);
  addSelectListener(theme, settings.theme);
  addInputListener(trayIcon, settings.trayIcon, switchesWithSettings.tray);
  addTrayIconPathListener(trayIconPath, settings.trayIconPath);
  addInputListener(updateFrequency, settings.updateFrequency);
  addInputListener(windowTransparency, settings.windowTransparency);
  addInputListener(showCustomTitlebar, settings.showCustomTitlebar);
  addInputListener(
    enableListenBrainz,
    settings.ListenBrainz.enabled,
    switchesWithSettings.listenBrainz,
  );
  addInputListener(ListenBrainzAPI, settings.ListenBrainz.api);
  addInputListener(ListenBrainzToken, settings.ListenBrainz.token);
  addInputListener(listenbrainz_delay, settings.ListenBrainz.delay);
  addInputListener(discord_details_prefix, settings.discord.detailsPrefix);
  addInputListener(discord_include_timestamps, settings.discord.includeTimestamps);
  addInputListener(discord_button_text, settings.discord.buttonText);
  addInputListener(
    discord_show_song,
    settings.discord.showSong,
    switchesWithSettings.discord_show_song,
  );
  addInputListener(discord_cycle_status, settings.discord.cycleStatus);
  addInputListener(discord_show_idle, settings.discord.showIdle);
  addInputListener(discord_idle_text, settings.discord.idleText);
  addInputListener(discord_using_text, settings.discord.usingText);
  addInputListener(userAgent, settings.advanced.userAgent);
  addSelectListener(controllerType, settings.advanced.controllerType);
  addInputListener(notificationImageDownscaling, settings.advanced.notificationImageDownscaling);
  addInputListener(mprisLocalAlbumArt, settings.advanced.mprisLocalAlbumArt);
});
