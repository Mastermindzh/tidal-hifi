import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Provides a local, per-cover `mpris:artUrl` for MPRIS clients.
 *
 * Publishing the remote Tidal image URL makes some clients (e.g. GNOME Shell) fetch and
 * decode a 1280x1280 image on their main thread, freezing the whole desktop on every track
 * change. The already downloaded album art (current.jpg) is local, but its path never changes,
 * and clients that cache icons by URI would keep showing the first cover forever. So each cover
 * gets its own copy with a unique file name, and only the latest copy is kept on disk.
 */
export class MprisArtCache {
  private current: { coverId: string; uri: string; filePath: string } | null = null;
  private readonly sourcePath: string;

  /**
   * @param sourcePath where the main process downloads the album art; the only file ever copied
   * @param directory where the per-cover copies are stored
   */
  constructor(
    sourcePath: string,
    private readonly directory: string,
    private readonly log: (message: string, error?: unknown) => void = () => {},
  ) {
    this.sourcePath = path.resolve(sourcePath);
  }

  /**
   * @param localAlbumArt path of the downloaded album art for the current track (may be empty while
   * downloading). It comes from the renderer, so anything but the known download path is ignored.
   * @param coverId identifier of the cover the local file belongs to (e.g. the remote image URL)
   * @returns a file:// URI to a per-cover copy of the album art, or "" when none is available
   */
  resolve(localAlbumArt: string | undefined, coverId: string): string {
    if (!localAlbumArt || path.resolve(localAlbumArt) !== this.sourcePath) {
      return "";
    }

    if (this.current?.coverId === coverId) {
      return this.current.uri;
    }

    const fileName = `${createHash("sha1").update(coverId).digest("hex").slice(0, 16)}.jpg`;
    const filePath = path.join(this.directory, fileName);

    try {
      mkdirSync(this.directory, { recursive: true });
      copyFileSync(this.sourcePath, filePath);
    } catch (error) {
      this.log("Could not copy album art for MPRIS", error);
      return "";
    }

    if (this.current && this.current.filePath !== filePath) {
      rmSync(this.current.filePath, { force: true });
    }

    this.current = { coverId, uri: pathToFileURL(filePath).href, filePath };
    return this.current.uri;
  }
}
