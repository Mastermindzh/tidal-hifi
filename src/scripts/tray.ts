import { existsSync } from "node:fs";
import { nativeImage, Tray, type BrowserWindow, type NativeImage } from "electron";

import { settings } from "../constants/settings";
import { SUPPORTED_TRAY_ICON_EXTENSIONS } from "../constants/trayIcon";
import { getMenu } from "./menu";
import { settingsStore } from "./settingsStore";

let tray: Tray;

// Heights in points. macOS draws a status item image at its native size instead
// of fitting it to the menu bar, so larger images have to be scaled down first.
const MAC_MENU_BAR_HEIGHT = 22;
const MAC_TRAY_ICON_HEIGHT = 18;
const MAC_SCALE_FACTORS = [1, 2];

/**
 * Check if the file has a supported image extension
 * @param filePath the file path to check
 * @returns true if the extension is supported
 */
function hasSupportedExtension(filePath: string): boolean {
  const lowerPath = filePath.toLowerCase();
  return SUPPORTED_TRAY_ICON_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
}

/**
 * Get the icon path to use for the tray icon
 * Checks if custom path is set and valid, otherwise uses default
 * @param defaultIcon the default bundled icon path
 * @returns the icon path to use
 */
function getTrayIconPath(defaultIcon: string): string {
  const customPath = settingsStore.get<string, string>(settings.trayIconPath);

  // Trim once and reuse
  const trimmedPath = customPath?.trim() || "";

  // If no custom path or set to "default", use the default icon
  if (trimmedPath === "" || trimmedPath.toLowerCase() === "default") {
    return defaultIcon;
  }

  // Check if the path has a supported extension
  if (!hasSupportedExtension(trimmedPath)) {
    return defaultIcon;
  }

  // Check if the custom path exists
  if (existsSync(trimmedPath)) {
    return trimmedPath;
  }

  // If path doesn't exist, fallback to default
  return defaultIcon;
}

/**
 * Get the image to hand to the tray.
 * On macOS, icons taller than the menu bar are scaled down (with a retina
 * representation); everywhere else the path is used as-is.
 * @param iconPath path of the icon to show
 * @returns the icon path, or a menu bar sized image on macOS
 */
export function createTrayImage(iconPath: string): string | NativeImage {
  if (process.platform !== "darwin") {
    return iconPath;
  }

  const source = nativeImage.createFromPath(iconPath);
  if (source.isEmpty() || source.getSize().height <= MAC_MENU_BAR_HEIGHT) {
    return iconPath;
  }

  const image = nativeImage.createEmpty();
  for (const scaleFactor of MAC_SCALE_FACTORS) {
    const height = MAC_TRAY_ICON_HEIGHT * scaleFactor;
    const representation = source.resize({ height, quality: "best" });
    image.addRepresentation({
      scaleFactor,
      width: representation.getSize().width,
      height,
      dataURL: representation.toDataURL(),
    });
  }
  return image;
}

export const addTray = (mainWindow: BrowserWindow, { icon = "" } = {}) => {
  const iconPath = getTrayIconPath(icon);
  tray = new Tray(createTrayImage(iconPath));
  tray.setIgnoreDoubleClickEvents(true);
  tray.setToolTip("Tidal-hifi");

  const menu = getMenu(mainWindow);

  tray.setContextMenu(menu);

  tray.on("click", () => {
    if (mainWindow.isVisible()) {
      if (!mainWindow.isFocused()) {
        mainWindow.focus();
      } else {
        mainWindow.hide();
      }
    } else {
      mainWindow.show();
    }
  });
};

export const refreshTray = (mainWindow: BrowserWindow) => {
  if (!tray) {
    addTray(mainWindow);
  }
};
