import type { BrowserWindow } from "electron";
import type { Request, Response, Router } from "express";

import { settings } from "../../../constants/settings";
import { settingsStore } from "../../../scripts/settingsStore";
import type { ReduxStoreType } from "../../../TidalControllers/ReduxController/ReduxStoreType";
import { Logger } from "../../logger";

type QueueOperation = "get" | "play" | "remove" | "add";
type QueuePosition = "next" | "last";
type QueueResult =
  | { ok: true; current?: string | null; next?: string[] }
  | { ok: false; reason: "no-store" | "not-in-queue" };

const queuePositions: QueuePosition[] = ["next", "last"];

/**
 * Runs inside Tidal's page (the main world) and works on Tidal's own Redux store with the same actions its play
 * queue panel dispatches. The store can't be reached from the preload, which runs in an isolated world: properties
 * that React sets on DOM nodes (`__reactFiber…`) are not visible there.
 *
 * Must stay self-contained (no imports or outside variables): it is sent to the page as source code. Keep it free of
 * syntax that the compiler turns into module-level helpers (async/await, object rest/spread), which would be missing
 * in the page.
 */
function runQueueOperation(
  operation: QueueOperation,
  trackId: number | null,
  position: QueuePosition,
): QueueResult {
  // Type-only references are erased when compiled, so this function stays self-contained.
  type Store = {
    dispatch: (action: { type: string; payload: unknown }) => void;
    getState: () => ReduxStoreType;
  };
  type Fiber = { memoizedProps?: { store?: Partial<Store> } | null; return: Fiber | null };
  const cacheKey = Symbol.for("tidal-hifi.reduxStore");
  const cache = globalThis as typeof globalThis & { [cacheKey]?: Store };
  const findStore = (): Store | undefined => {
    for (const element of document.body?.querySelectorAll("*") ?? []) {
      const fiberKey = Object.keys(element).find((key) => key.startsWith("__reactFiber"));
      const nodeProps = element as unknown as Record<string, Fiber | undefined>;
      for (let fiber = fiberKey ? nodeProps[fiberKey] : null; fiber; fiber = fiber.return) {
        const store = fiber.memoizedProps?.store;
        if (store?.dispatch && store.getState) return store as Store;
      }
    }
    return undefined;
  };
  const store = cache[cacheKey] ?? (cache[cacheKey] = findStore());
  const queue = store?.getState()?.playQueue;
  if (!store || !Array.isArray(queue?.elements)) return { ok: false, reason: "no-store" };

  const ids = queue.elements.map((element) => String(element.mediaItemId));
  const currentIndex = queue.currentIndex;
  if (operation === "get") {
    return { ok: true, current: ids[currentIndex] ?? null, next: ids.slice(currentIndex + 1) };
  }
  if (operation === "add") {
    store.dispatch({
      type: "playQueue/ADD_MEDIA_ITEMS_TO_QUEUE",
      payload: {
        mediaItemIds: [trackId],
        position,
        sourceContext: { id: null, type: "UNKNOWN" },
      },
    });
    return { ok: true };
  }
  // play / remove: the first upcoming entry of that track
  const index = ids.findIndex((id, i) => i > currentIndex && id === String(trackId));
  if (index < 0) return { ok: false, reason: "not-in-queue" };
  if (operation === "play") {
    store.dispatch({ type: "playQueue/MOVE_TO", payload: index });
  } else {
    store.dispatch({
      type: "playQueue/REMOVE_ELEMENT",
      payload: { uid: queue.elements[index].uid },
    });
  }
  return { ok: true };
}

/** A Tidal track id as a number (at most 15 digits, so it stays exact), or null if it isn't one */
const parseTrackId = (value: unknown): number | null =>
  typeof value === "string" && /^\d{1,15}$/.test(value) ? Number.parseInt(value, 10) : null;

export const addQueueControl = (expressApp: Router, mainWindow: BrowserWindow) => {
  const run = async (
    res: Response,
    operation: QueueOperation,
    trackId: number | null = null,
    position: QueuePosition = "last",
  ) => {
    try {
      // No request text goes into the code: the track id is a number and the position one of two literals.
      const result: QueueResult = await mainWindow.webContents.executeJavaScript(
        `(${runQueueOperation.toString()})(${JSON.stringify(operation)}, ${JSON.stringify(trackId)}, ${JSON.stringify(position)})`,
      );
      if (result.ok) {
        if (operation === "get") {
          res.json({ current: result.current, next: result.next });
        } else {
          res.sendStatus(200);
        }
      } else if (result.reason === "not-in-queue") {
        res.status(404).type("text/plain").send("Track not in the upcoming queue");
      } else {
        res.status(503).type("text/plain").send("Play queue not available yet");
      }
    } catch (error) {
      Logger.log(`[queue] ${operation} failed`, { error: String(error) });
      res.status(500).type("text/plain").send("Queue operation failed");
    }
  };

  const withTrackId =
    (operation: QueueOperation) =>
    (req: Request, res: Response): void => {
      const trackId = parseTrackId(req.params.trackId);
      if (trackId === null) {
        res
          .status(400)
          .type("text/plain")
          .send("Invalid track id, expected a numeric Tidal track id");
        return;
      }
      if (operation !== "add") {
        void run(res, operation, trackId);
        return;
      }
      const requested = req.query.position ?? "last";
      const position = queuePositions.find((known) => known === requested);
      if (!position) {
        res
          .status(400)
          .type("text/plain")
          .send(`Invalid position, expected one of: ${queuePositions.join(", ")}`);
        return;
      }
      void run(res, operation, trackId, position);
    };

  if (settingsStore.get(settings.playBackControl)) {
    /**
     * @swagger
     * tags:
     *   name: queue
     *   description: Read and change the play queue
     * components:
     *   schemas:
     *     PlayQueue:
     *       type: object
     *       properties:
     *         current:
     *           type: string
     *           nullable: true
     *           description: Tidal ID of the track that is playing (or paused)
     *           example: "15257936"
     *         next:
     *           type: array
     *           description: Tidal IDs of the upcoming tracks, in play order (shuffle included)
     *           items:
     *             type: string
     *           example: ["463900364", "77640617"]
     *   responses:
     *     QueueUnavailable:
     *       description: The play queue is not available yet (Tidal is still loading)
     *       content:
     *         text/plain:
     *           schema:
     *             type: string
     *     QueueFailed:
     *       description: The queue operation failed in Tidal's page
     *       content:
     *         text/plain:
     *           schema:
     *             type: string
     *     InvalidQueueRequest:
     *       description: Invalid track id (or position)
     *       content:
     *         text/plain:
     *           schema:
     *             type: string
     *     NotInQueue:
     *       description: The track is not in the upcoming queue
     *       content:
     *         text/plain:
     *           schema:
     *             type: string
     */

    /**
     * @swagger
     * /player/queue:
     *   get:
     *     summary: Get the play queue
     *     tags: [queue]
     *     responses:
     *       200:
     *         description: Ok
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/PlayQueue'
     *       503:
     *         $ref: '#/components/responses/QueueUnavailable'
     *       500:
     *         $ref: '#/components/responses/QueueFailed'
     */
    expressApp.get("/player/queue", (_req, res) => {
      void run(res, "get");
    });

    /**
     * @swagger
     * /player/queue/add/{trackId}:
     *   post:
     *     summary: Add a track to the play queue (best effort, an id Tidal doesn't know is ignored by Tidal)
     *     tags: [queue]
     *     parameters:
     *       - in: path
     *         name: trackId
     *         description: Tidal ID of the track
     *         required: true
     *         schema:
     *           type: string
     *         example: "15257936"
     *       - in: query
     *         name: position
     *         description: >-
     *           `next` plays it right after the current track. `last` adds it after the tracks already added to the
     *           queue, like Tidal's own "Add to queue" (before the rest of the album or playlist that is playing).
     *         required: false
     *         schema:
     *           type: string
     *           enum: [next, last]
     *           default: last
     *     responses:
     *       200:
     *         description: Ok
     *         content:
     *           text/plain:
     *             schema:
     *               $ref: '#/components/schemas/OkResponse'
     *       400:
     *         $ref: '#/components/responses/InvalidQueueRequest'
     *       503:
     *         $ref: '#/components/responses/QueueUnavailable'
     *       500:
     *         $ref: '#/components/responses/QueueFailed'
     */
    expressApp.post("/player/queue/add/:trackId", withTrackId("add"));

    /**
     * @swagger
     * /player/queue/play/{trackId}:
     *   post:
     *     summary: Jump to a track in the upcoming queue (its first entry), without skipping through the tracks before it
     *     tags: [queue]
     *     parameters:
     *       - in: path
     *         name: trackId
     *         description: Tidal ID of the track
     *         required: true
     *         schema:
     *           type: string
     *         example: "15257936"
     *     responses:
     *       200:
     *         description: Ok
     *         content:
     *           text/plain:
     *             schema:
     *               $ref: '#/components/schemas/OkResponse'
     *       400:
     *         $ref: '#/components/responses/InvalidQueueRequest'
     *       404:
     *         $ref: '#/components/responses/NotInQueue'
     *       503:
     *         $ref: '#/components/responses/QueueUnavailable'
     *       500:
     *         $ref: '#/components/responses/QueueFailed'
     */
    expressApp.post("/player/queue/play/:trackId", withTrackId("play"));

    /**
     * @swagger
     * /player/queue/{trackId}:
     *   delete:
     *     summary: Remove a track from the upcoming queue (its first entry)
     *     tags: [queue]
     *     parameters:
     *       - in: path
     *         name: trackId
     *         description: Tidal ID of the track
     *         required: true
     *         schema:
     *           type: string
     *         example: "15257936"
     *     responses:
     *       200:
     *         description: Ok
     *         content:
     *           text/plain:
     *             schema:
     *               $ref: '#/components/schemas/OkResponse'
     *       400:
     *         $ref: '#/components/responses/InvalidQueueRequest'
     *       404:
     *         $ref: '#/components/responses/NotInQueue'
     *       503:
     *         $ref: '#/components/responses/QueueUnavailable'
     *       500:
     *         $ref: '#/components/responses/QueueFailed'
     */
    expressApp.delete("/player/queue/:trackId", withTrackId("remove"));
  }
};
