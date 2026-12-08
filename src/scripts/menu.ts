import { app, BrowserWindow, Menu } from "electron";

import { isWindowTransparencyEnabled } from "../features/windowTransparency/windowTransparency";
import values from "./../constants/values";
import { showSettingsWindow } from "./settings";

const isMac = process.platform === "darwin";

const settingsMenuEntry = {
  label: "Settings",
  click() {
    showSettingsWindow();
  },
  accelerator: "Control+=",
};

const tidalMagazineEntry = {
  label: "Magazine",
  click() {
    const magazineWindow = new BrowserWindow({
      transparent: isWindowTransparencyEnabled(),
      autoHideMenuBar: true,
      webPreferences: {
        sandbox: false,
        plugins: true,
        devTools: true, // I like tinkering, others might too
      },
    });
    magazineWindow.loadURL("https://tidal.com/magazine/");
    magazineWindow.show();
  },
  accelerator: "Control+M",
};

const quitMenuEntry = {
  label: "Quit",
  click() {
    app.quit();
  },
  accelerator: "Control+Q",
};

export const getMenu = (mainWindow: BrowserWindow) => {
  const toggleWindow = {
    label: "Toggle Window",
    click: () => {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    },
  };

  const mainMenu = [
    ...(isMac
      ? [
          {
            label: values.name,
            submenu: [
              settingsMenuEntry,
              { type: "separator" },
              { role: "services" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideothers" },
              { role: "unhide" },
              { type: "separator" },
              tidalMagazineEntry,
              quitMenuEntry,
            ],
          },
        ]
      : []),
    {
      label: "File",
      submenu: [settingsMenuEntry, tidalMagazineEntry, isMac ? { role: "close" } : quitMenuEntry],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        ...(isMac
          ? [
              { role: "pasteAndMatchStyle" },
              { role: "delete" },
              { role: "selectAll" },
              { type: "separator" },
              {
                label: "Speech",
                submenu: [{ role: "startspeaking" }, { role: "stopspeaking" }],
              },
            ]
          : [{ role: "delete" }, { type: "separator" }, { role: "selectAll" }]),
        { type: "separator" },
        settingsMenuEntry,
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forcereload" },
        { type: "separator" },
        { role: "resetzoom" },
        { role: "zoomin" },
        { role: "zoomout" },
        { type: "separator" },
        { role: "togglefullscreen" },
        { role: "toggledevtools" },
      ],
    },
    {
      label: "Window",
      submenu: [
        { role: "minimize" },
        toggleWindow,
        ...(isMac
          ? [{ type: "separator" }, { role: "front" }, { type: "separator" }, { role: "window" }]
          : [{ role: "close" }]),
      ],
    },
    settingsMenuEntry,
    toggleWindow,
    tidalMagazineEntry,
    quitMenuEntry,
  ];

  return Menu.buildFromTemplate(mainMenu as any);
};

export const addMenu = (mainWindow: BrowserWindow) => {
  Menu.setApplicationMenu(getMenu(mainWindow));
};
