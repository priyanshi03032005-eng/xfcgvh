import { CATEGORY_ORDER, PLAYLIST_SOURCES } from "./data.js";

export const createState = () => {
  const categories = CATEGORY_ORDER.filter((category) =>
    PLAYLIST_SOURCES.some((p) => p.category === category)
  );

  return {
    categories,
    selectedCategories: new Set(categories),
    playlistCache: new Map(),

    powerOn: false,
    channelIndex: 0,
    volume: 60,
    muted: false,

    // YouTube player wiring
    player: null,
    playerReady: false,
    probePlayer: null,
    probeReady: false,
    ytInitDone: false,
    ytApiFailed: false,

    // Derived content
    activeChannels: [],
    tunedVideoId: null,
    pendingVideoId: null,
    errorStreak: 0,

    // Playlist indexing flow
    refreshNeeded: false,
    refreshing: false,
    retuneAfterRefresh: false,
  };
};

