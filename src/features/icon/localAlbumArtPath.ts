import path from "node:path";
import { app } from "electron";

/** Where the main process downloads the album art of the current track. */
export const getLocalAlbumArtPath = (): string => path.join(app.getPath("userData"), "current.jpg");
