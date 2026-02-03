import { PLAYLIST_SOURCES } from "./data.js";

export const selectedPlaylistIds = (state) =>
  PLAYLIST_SOURCES.filter((p) => state.selectedCategories.has(p.category)).map(
    (p) => p.listId
  );

export const buildActiveChannels = (state) => {
  const result = [];
  const seen = new Set();

  state.categories.forEach((category) => {
    if (!state.selectedCategories.has(category)) {
      return;
    }

    PLAYLIST_SOURCES.filter((p) => p.category === category).forEach((source) => {
      const cached = state.playlistCache.get(source.listId);
      const ids =
        cached?.status === "loaded" &&
        Array.isArray(cached.videoIds) &&
        cached.videoIds.length > 0
          ? cached.videoIds
          : [source.seedVideoId];

      ids.forEach((videoId) => {
        if (!videoId || seen.has(videoId)) {
          return;
        }
        seen.add(videoId);
        result.push({ category, videoId, listId: source.listId });
      });
    });
  });

  return result;
};

export const currentChannel = (state) => {
  if (state.activeChannels.length === 0) {
    return null;
  }
  const idx =
    ((state.channelIndex % state.activeChannels.length) +
      state.activeChannels.length) %
    state.activeChannels.length;
  return state.activeChannels[idx];
};

export const getPlaylistLoadProgress = (state) => {
  const listIds = selectedPlaylistIds(state);
  const total = listIds.length;
  let loaded = 0;
  let failed = 0;
  listIds.forEach((id) => {
    const status = state.playlistCache.get(id)?.status;
    if (status === "loaded") {
      loaded += 1;
    }
    if (status === "failed") {
      failed += 1;
    }
  });
  return { loaded, failed, total, done: loaded + failed };
};

export const getCategoryVideoCount = (state, category) => {
  const seen = new Set();
  PLAYLIST_SOURCES.filter((p) => p.category === category).forEach((source) => {
    const cached = state.playlistCache.get(source.listId);
    const ids =
      cached?.status === "loaded" &&
      Array.isArray(cached.videoIds) &&
      cached.videoIds.length > 0
        ? cached.videoIds
        : [source.seedVideoId];
    ids.forEach((id) => {
      if (id) {
        seen.add(id);
      }
    });
  });
  return seen.size;
};

export const getCategoryPlaylistProgress = (state, category) => {
  const sources = PLAYLIST_SOURCES.filter((p) => p.category === category);
  const total = sources.length;
  let loaded = 0;
  let failed = 0;
  sources.forEach((s) => {
    const status = state.playlistCache.get(s.listId)?.status;
    if (status === "loaded") {
      loaded += 1;
    }
    if (status === "failed") {
      failed += 1;
    }
  });
  return { loaded, failed, total, done: loaded + failed };
};
