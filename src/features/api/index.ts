import cors from "cors";
import { dialog, type BrowserWindow } from "electron";
import express from "express";
import swaggerUi from "swagger-ui-express";

import { settings } from "../../constants/settings";
import { settingsStore } from "../../scripts/settingsStore";
import { Logger } from "../logger";
import { addCurrentInfo } from "./features/current";
import { addHealthEndpoint } from "./features/health";
import { addPlaybackControl } from "./features/player";
import { addQueueControl } from "./features/queue";
import { addRemoteControl } from "./features/remote";
import { addSettingsAPI } from "./features/settings/settings";
import { addLegacyApi } from "./legacy";
import swaggerSpec from "./swagger.json";

/**
 * Function to enable TIDAL Hi-Fi's express api
 */
export const startApi = (mainWindow: BrowserWindow) => {
  const port = settingsStore.get<string, number>(settings.apiSettings.port);
  const hostname = settingsStore.get<string, string>(settings.apiSettings.hostname) ?? "127.0.0.1";

  // Called from an async "ready" handler, so a sync throw here would otherwise fail silently.
  try {
    createApi(mainWindow, port, hostname);
  } catch (error) {
    Logger.log("Api failed to start", error);
    dialog.showErrorBox("Api failed to start.", String(error));
  }
};

const createApi = (mainWindow: BrowserWindow, port: number, hostname: string) => {
  const expressApp = express();
  expressApp.use(cors());
  expressApp.use(express.json());
  expressApp.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  expressApp.get("/", (_req, res) => {
    res.redirect("/docs");
  });
  expressApp.get("/swagger.json", (_req, res) => {
    res.json(swaggerSpec);
  });

  // add features
  addHealthEndpoint(expressApp);
  addLegacyApi(expressApp, mainWindow);
  addPlaybackControl(expressApp, mainWindow);
  addQueueControl(expressApp, mainWindow);
  addCurrentInfo(expressApp);
  addSettingsAPI(expressApp, mainWindow);
  addRemoteControl(expressApp);

  const expressInstance = expressApp.listen(port, hostname);
  expressInstance.on("listening", () => {
    Logger.log(`Api listening on ${hostname}:${port}`);
  });
  expressInstance.on("error", (e: NodeJS.ErrnoException) => {
    let message = e.code ?? e.message;
    if (e.code === "EADDRINUSE") {
      message = `Port ${port} in use.`;
    }

    Logger.log("Api failed to start", e);
    dialog.showErrorBox("Api failed to start.", message);
  });
};
