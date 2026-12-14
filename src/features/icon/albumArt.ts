import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { app } from "electron";

import { downloadImage } from "./downloadImage";

const ALBUM_ART_FILE_NAME = /^[0-9a-f]{16}\.jpg$/;

let currentFile = "";
let latestRequest = 0;

const getAlbumArtDirectory = (): string => path.join(app.getPath("userData"), "album-art");

/**
 * Download the album art of the current track to `<userData>/album-art/<hash of the url>.jpg`.
 *
 * Every cover gets its own file name so clients that cache images by path/URI (e.g. GNOME Shell
 * for `mpris:artUrl`) pick up the new cover, while tracks from the same album share one file.
 * Only the latest cover is kept on disk.
 * @returns the path of the downloaded image, or "" when it failed or a newer download started
 */
export const downloadAlbumArt = async (imageUrl: string): Promise<string> => {
  const request = ++latestRequest;
  const directory = getAlbumArtDirectory();
  const hash = createHash("sha1").update(imageUrl).digest("hex").slice(0, 16);
  const destination = path.join(directory, `${hash}.jpg`);
  if (destination === currentFile) {
    return destination;
  }

  // Download to a temporary file first so nobody ever reads a half-written image.
  const tempFile = path.join(directory, `${randomUUID()}.tmp`);
  mkdirSync(directory, { recursive: true });
  const downloaded = await downloadImage(imageUrl, tempFile);
  if (!downloaded || request !== latestRequest) {
    rmSync(tempFile, { force: true });
    return "";
  }

  renameSync(tempFile, destination);
  if (currentFile && currentFile !== destination) {
    rmSync(currentFile, { force: true });
  }
  currentFile = destination;
  return destination;
};

/**
 * Whether a path (e.g. `localAlbumArt` reported by the renderer) points at an album art file
 * created by {@link downloadAlbumArt}.
 */
export const isAlbumArtPath = (filePath: unknown): filePath is string =>
  typeof filePath === "string" &&
  path.dirname(path.resolve(filePath)) === getAlbumArtDirectory() &&
  ALBUM_ART_FILE_NAME.test(path.basename(filePath));

/** Remove album art left over from a previous session (and the legacy `current.jpg`). */
export const clearAlbumArt = (): void => {
  const directory = getAlbumArtDirectory();
  try {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isFile()) {
        rmSync(path.join(directory, entry.name), { force: true });
      }
    }
  } catch {
    // The folder doesn't exist yet
  }
  rmSync(path.join(app.getPath("userData"), "current.jpg"), { force: true });
};
