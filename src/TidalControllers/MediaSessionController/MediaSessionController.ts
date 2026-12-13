import { Logger } from "../../features/logger";
import { getTrackURL } from "../../features/tidal/url";
import { convertSecondsToClockFormat } from "../../features/time/parse";
import type { MediaInfo } from "../../models/mediaInfo";
import { MediaStatus } from "../../models/mediaStatus";
import type { PlayMediaRequest } from "../../models/playableMedia";
import type { RepeatStateType } from "../../models/repeatState";
import { constrainPollingInterval } from "../../utility/pollingConstraints";
import type { DomControllerOptions } from "../DomController/DomControllerOptions";
import { DomTidalController } from "../DomController/DomTidalController";
import type { TidalController } from "../TidalController";

export interface MediaSessionControllerOptions {
  refreshInterval?: number;
  fallbackDomControllerOptions?: DomControllerOptions;
}

/**
 * How long to hold updates while the MediaSession and the DOM footer show different tracks,
 * before publishing anyway (in case a title is formatted differently in the two places).
 */
const MAX_TRACK_SYNC_WAIT_MS = 3000;

export class MediaSessionController implements TidalController<MediaSessionControllerOptions> {
  private updateSubscriber!: (state: Partial<MediaInfo>) => void;
  private mediaSession: MediaSession | null = null;
  private refreshInterval: number = 500;
  private intervalId?: NodeJS.Timeout;
  private lastMediaInfo: Partial<MediaInfo> = {};
  private supportsMediaSession: boolean = false;
  private unsyncedTracks?: string;
  private unsyncedSince = 0;
  private readonly fallbackDomController: DomTidalController;

  constructor() {
    // Initialize fallback DOM controller (without bootstrapping)
    this.fallbackDomController = new DomTidalController();

    // Check MediaSession API availability
    this.supportsMediaSession = "mediaSession" in navigator;

    if (this.supportsMediaSession) {
      this.mediaSession = navigator.mediaSession;
      this.setupMediaSession();
      Logger.log("MediaSession API available");
    } else {
      Logger.log("MediaSession API not available - controller will have limited functionality");
    }
  }

  private setupMediaSession(): void {
    if (!this.mediaSession) return;

    // Set up core MediaSession action handlers - delegate to TidalController interface methods
    this.mediaSession.setActionHandler("play", () => this.play());
    this.mediaSession.setActionHandler("pause", () => this.pause());
    this.mediaSession.setActionHandler("previoustrack", () => this.previous());
    this.mediaSession.setActionHandler("nexttrack", () => this.next());
    this.mediaSession.setActionHandler("stop", () => this.stop());
  }

  private startPolling(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    this.intervalId = setInterval(() => {
      try {
        // Read the existing MediaSession metadata set by Tidal
        const mediaMetadata = navigator.mediaSession?.metadata;

        if (mediaMetadata) {
          if (!this.isDomInSyncWithMediaSession()) {
            return;
          }

          const current = this.getCurrentTime();
          const duration = this.getDuration();

          // Convert MediaMetadata to our MediaInfo format using internal getters
          const currentMediaInfo: Partial<MediaInfo> = {
            title: this.getTitle(),
            artists: this.getArtistsString(),
            artistsArray: this.getArtists(),
            album: this.getAlbumName(),
            playingFrom: this.getPlayingFrom(),
            status: this.getCurrentlyPlayingStatus(),
            url: getTrackURL(this.getTrackId()),
            current: convertSecondsToClockFormat(current),
            currentInSeconds: current,
            duration: convertSecondsToClockFormat(duration),
            durationInSeconds: duration,
            image: this.getSongImage(),
            icon: this.getSongIcon(),
            favorite: this.isFavorite(),
            trackId: this.getTrackId(),
            volume: this.getVolume(),
            player: {
              status: this.getCurrentlyPlayingStatus(),
              shuffle: this.getCurrentShuffleState(),
              repeat: this.getCurrentRepeatState(),
            },
            audioQuality: this.fallbackDomController.getAudioQuality(),
          };

          // Only update if something changed
          if (JSON.stringify(currentMediaInfo) !== JSON.stringify(this.lastMediaInfo)) {
            this.lastMediaInfo = currentMediaInfo;

            if (this.updateSubscriber) {
              this.updateSubscriber(currentMediaInfo);
            }
          }
        } else {
          Logger.log("No MediaSession metadata available yet");
        }
      } catch (error) {
        Logger.log(
          "Error in MediaSessionController polling:",
          error instanceof Error ? error.message : error,
        );
      }
    }, this.refreshInterval);
  }

  /**
   * The title and artwork come from the MediaSession, but the artists (and track ID) come from
   * the DOM footer. On a track change one of the two updates up to a second before the other, so
   * an update in between would pair one track's title with another track's artists (and send an
   * extra notification). Hold updates until both show the same track (same title and primary
   * artist), or for at most MAX_TRACK_SYNC_WAIT_MS.
   */
  private isDomInSyncWithMediaSession(): boolean {
    const sessionTrack = [this.getTitle(), navigator.mediaSession?.metadata?.artist ?? ""].map(
      (value) => value.trim(),
    );
    const domTrack = [
      this.fallbackDomController.getTitle(),
      this.fallbackDomController.getArtists()[0] ?? "",
    ].map((value) => value.trim());

    const inSync = sessionTrack.every(
      (value, index) => !value || !domTrack[index] || value === domTrack[index],
    );
    if (inSync) {
      this.unsyncedTracks = undefined;
      return true;
    }

    const tracks = JSON.stringify([sessionTrack, domTrack]);
    if (this.unsyncedTracks !== tracks) {
      this.unsyncedTracks = tracks;
      this.unsyncedSince = Date.now();
    }
    return Date.now() - this.unsyncedSince >= MAX_TRACK_SYNC_WAIT_MS;
  }

  private stopPolling(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  bootstrap(options: MediaSessionControllerOptions): void {
    if (options?.refreshInterval) {
      this.refreshInterval = constrainPollingInterval(options.refreshInterval);
    }

    // Configure fallback DOM controller if options provided (but don't bootstrap it)
    if (options?.fallbackDomControllerOptions) {
      // We don't call bootstrap() to avoid starting its interval polling
      Logger.log("MediaSessionController: DomTidalController fallback configured");
    }

    this.startPolling();

    Logger.log(
      `MediaSessionController bootstrapped with refresh interval: ${this.refreshInterval}ms`,
    );
  }

  onMediaInfoUpdate(callback: (state: Partial<MediaInfo>) => void): void {
    this.updateSubscriber = callback;
  }

  // =============================================================================
  // MediaSession-based implementation - reading from Tidal's MediaSession
  // =============================================================================

  getAlbumName(): string {
    return navigator.mediaSession?.metadata?.album || "";
  }

  getTitle(): string {
    return navigator.mediaSession?.metadata?.title || "";
  }

  getArtists(): string[] {
    // navigator.mediaSession.metadata.artist only carries the primary artist, so read the
    // full list from the DOM instead (the footer lists every credited artist).
    return this.fallbackDomController.getArtists();
  }

  getArtistsString(): string {
    // Join all credited artists (the MediaSession metadata exposes only the first one).
    return this.fallbackDomController.getArtistsString();
  }

  getSongIcon(): string {
    const artwork = navigator.mediaSession?.metadata?.artwork;
    return artwork && artwork.length > 0 ? artwork[0].src : "";
  }

  getSongImage(): string {
    const artwork = navigator.mediaSession?.metadata?.artwork;
    if (artwork && artwork.length > 0) {
      // Find the highest resolution image by parsing sizes (e.g., "1280x1280" -> 1280)
      const highestResArtwork = artwork.reduce((highest, current) => {
        const currentSize = Number.parseInt(current.sizes?.split("x")[0] || "0");
        const highestSize = Number.parseInt(highest.sizes?.split("x")[0] || "0");
        return currentSize > highestSize ? current : highest;
      });
      return highestResArtwork.src;
    }
    return this.getSongIcon();
  }

  destroy(): void {
    this.stopPolling();

    // Clear MediaSession handlers
    if (this.mediaSession) {
      try {
        const actions: MediaSessionAction[] = [
          "play",
          "pause",
          "previoustrack",
          "nexttrack",
          "stop",
          "seekbackward",
          "seekforward",
          "seekto",
        ];
        actions.forEach((action) => {
          try {
            this.mediaSession?.setActionHandler(action, null);
          } catch {
            // Ignore individual action cleanup errors
          }
        });
        this.mediaSession.metadata = null;
      } catch (error) {
        Logger.log("Error while cleaning up MediaSession", { error });
      }
    }

    Logger.log("MediaSessionController destroyed");
  }

  getCurrentlyPlayingStatus(): MediaStatus {
    const playbackState = navigator.mediaSession?.playbackState;
    if (playbackState === "playing") {
      return MediaStatus.playing;
    } else if (playbackState === "paused") {
      return MediaStatus.paused;
    } else {
      // "none" or undefined - fallback to DOM controller
      return this.fallbackDomController.getCurrentlyPlayingStatus();
    }
  }

  // =============================================================================
  // Non-MediaSession methods - not implemented for MediaSession controller
  // These methods would require DOM manipulation or other approaches
  // =============================================================================

  playPause(): void {
    this.fallbackDomController.playPause();
  }

  play(): void {
    this.fallbackDomController.play();
  }

  pause(): void {
    this.fallbackDomController.pause();
  }

  stop(): void {
    this.fallbackDomController.stop();
  }

  next(): void {
    this.fallbackDomController.next();
  }

  previous(): void {
    this.fallbackDomController.previous();
  }

  repeat(): void {
    this.fallbackDomController.repeat();
  }

  toggleShuffle(): void {
    this.fallbackDomController.toggleShuffle();
  }

  playMedia(request: PlayMediaRequest): Promise<void> {
    return this.fallbackDomController.playMedia(request);
  }

  toggleFavorite(): void {
    this.fallbackDomController.toggleFavorite();
  }

  getCurrentShuffleState(): boolean {
    return this.fallbackDomController.getCurrentShuffleState();
  }

  getCurrentRepeatState(): RepeatStateType {
    return this.fallbackDomController.getCurrentRepeatState();
  }

  getTrackId(): string {
    return this.fallbackDomController.getTrackId();
  }

  getCurrentTime(): number {
    return this.fallbackDomController.getCurrentTime();
  }

  setCurrentTime(time: number): void {
    this.fallbackDomController.setCurrentTime(time);
  }

  getDuration(): number {
    return this.fallbackDomController.getDuration();
  }

  getVolume(): number {
    return this.fallbackDomController.getVolume();
  }

  setVolume(volume: number) {
    this.fallbackDomController.setVolume(volume);
  }

  getPlayingFrom(): string {
    return this.fallbackDomController.getPlayingFrom();
  }

  isFavorite(): boolean {
    return this.fallbackDomController.isFavorite();
  }
}
