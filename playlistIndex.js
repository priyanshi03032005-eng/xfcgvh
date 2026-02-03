import { buildActiveChannels, selectedPlaylistIds } from "./channels.js";
import { fetchPlaylistVideoIds } from "./youtube.js";

const RETRY_MS = 25_000;

export const ensurePlaylistLoaded = async (state, listId) => {
  const cached = state.playlistCache.get(listId);
  if (cached?.status === "loaded") {
    return cached.videoIds;
  }
  if (cached?.status === "loading" && cached.promise) {
    return cached.promise;
  }
  if (cached?.status === "failed" && typeof cached.lastAttemptAt === "number") {
    if (Date.now() - cached.lastAttemptAt < RETRY_MS) {
      return [];
    }
  }

  const promise = (async () => {
    const ids = await fetchPlaylistVideoIds(state, listId);
    const unique = Array.from(new Set(ids)).filter(Boolean);
    if (unique.length === 0) {
      // Don't permanently cache empty results; YouTube often fails to expose playlist items
      // on first attempt due to embed restrictions, slow loads, or blockers.
      state.playlistCache.set(listId, {
        status: "failed",
        videoIds: [],
        lastAttemptAt: Date.now(),
      });
      return [];
    }
    state.playlistCache.set(listId, { status: "loaded", videoIds: unique });
    return unique;
  })();

  state.playlistCache.set(listId, { status: "loading", videoIds: [], promise });
  return promise;
};

export const requestRefresh = (state, elements, ui, retune, refreshImpl) => {
  state.refreshNeeded = true;
  if (retune) {
    state.retuneAfterRefresh = true;
  }

  // Immediate seed channels so playback can start while indexing.
  state.activeChannels = buildActiveChannels(state);
  if (state.retuneAfterRefresh) {
    state.channelIndex = 0;
    state.tunedVideoId = null;
  } else if (state.tunedVideoId) {
    const idx = state.activeChannels.findIndex((c) => c.videoId === state.tunedVideoId);
    if (idx >= 0) {
      state.channelIndex = idx;
    }
  }

  ui.updateChannelGrid(state, elements);
  ui.updateChannelStatus(state, elements);
  ui.updateScreen(state, elements);
  void refreshImpl();
};

export const refreshActiveChannelsFactory = (state, elements, ui) => {
  const refreshActiveChannels = async () => {
    if (state.refreshing) {
      return;
    }
    if (!state.probeReady) {
      return;
    }

    state.refreshing = true;
    try {
      while (state.refreshNeeded) {
        state.refreshNeeded = false;
        const listIds = selectedPlaylistIds(state);

        state.activeChannels = buildActiveChannels(state);
        ui.updateChannelGrid(state, elements);
        ui.updateChannelStatus(state, elements);
        ui.updateScreen(state, elements);

        for (const listId of listIds) {
          if (state.refreshNeeded) {
            break;
          }
          // eslint-disable-next-line no-await-in-loop
          await ensurePlaylistLoaded(state, listId);
          if (state.refreshNeeded) {
            break;
          }

          state.activeChannels = buildActiveChannels(state);
          if (!state.retuneAfterRefresh && state.tunedVideoId) {
            const idx = state.activeChannels.findIndex((c) => c.videoId === state.tunedVideoId);
            if (idx >= 0) {
              state.channelIndex = idx;
            } else {
              state.channelIndex = Math.min(
                state.channelIndex,
                Math.max(0, state.activeChannels.length - 1)
              );
            }
          }
          ui.updateChannelGrid(state, elements);
          ui.updateChannelStatus(state, elements);
        }

        state.activeChannels = buildActiveChannels(state);
        state.errorStreak = 0;

        if (state.retuneAfterRefresh) {
          state.channelIndex = 0;
          state.tunedVideoId = null;
          state.retuneAfterRefresh = false;
        }

        ui.updateChannelGrid(state, elements);
        ui.updateChannelStatus(state, elements);
        ui.updateScreen(state, elements);
      }
    } finally {
      state.refreshing = false;
      ui.updateChannelStatus(state, elements);
    }
  };

  return refreshActiveChannels;
};
