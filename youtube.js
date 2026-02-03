import { getQueryParam } from "./utils.js";

export const stopPlayback = (state) => {
  state.tunedVideoId = null;
  state.pendingVideoId = null;
  if (state.playerReady && state.player) {
    try {
      state.player.stopVideo();
    } catch {
      // Ignore.
    }
  }
};

export const applyVolumeToPlayer = (state) => {
  if (!state.playerReady || !state.player) {
    return;
  }
  if (state.muted) {
    state.player.mute();
  } else {
    state.player.unMute();
    state.player.setVolume(state.volume);
  }
};

export const loadVideo = (state, videoId) => {
  if (!videoId) {
    return;
  }
  if (!state.playerReady || !state.player) {
    state.pendingVideoId = videoId;
    return;
  }

  try {
    state.player.loadVideoById({ videoId, startSeconds: 0 });
  } catch {
    // Ignore.
  }

  applyVolumeToPlayer(state);
};

export const fetchPlaylistVideoIds = (state, listId) =>
  new Promise((resolve) => {
    if (!state.probeReady || !state.probePlayer) {
      resolve([]);
      return;
    }

    try {
      state.probePlayer.cuePlaylist({
        listType: "playlist",
        list: listId,
        index: 0,
      });
    } catch {
      resolve([]);
      return;
    }

    const startedAt = Date.now();
    const poll = () => {
      if (!state.probeReady || !state.probePlayer) {
        resolve([]);
        return;
      }

      let loadedListId = null;
      let ids = null;

      try {
        loadedListId = getQueryParam(state.probePlayer.getVideoUrl?.(), "list");
      } catch {
        loadedListId = null;
      }

      try {
        ids = state.probePlayer.getPlaylist?.();
      } catch {
        ids = null;
      }

      if (loadedListId === listId && Array.isArray(ids) && ids.length > 0) {
        resolve(ids);
        return;
      }

      if (Date.now() - startedAt > 12000) {
        resolve([]);
        return;
      }

      setTimeout(poll, 200);
    };

    poll();
  });

export const initYouTubePlayers = (state, elements, callbacks) => {
  if (state.ytInitDone) {
    return;
  }
  if (!window.YT || !window.YT.Player) {
    return;
  }
  state.ytInitDone = true;

  const defaultVideoId = "UMaUYCifwfw";
  const origin =
    window.location.origin && window.location.origin !== "null"
      ? window.location.origin
      : undefined;

  state.player = new YT.Player(elements.screenPlayer, {
    width: "100%",
    height: "100%",
    videoId: defaultVideoId,
    host: "https://www.youtube-nocookie.com",
    playerVars: {
      autoplay: 1,
      controls: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      mute: 1,
      ...(origin ? { origin } : {}),
    },
    events: {
      onReady: () => {
        state.playerReady = true;
        callbacks.onPlayerReady?.();
        if (state.pendingVideoId) {
          const next = state.pendingVideoId;
          state.pendingVideoId = null;
          state.tunedVideoId = null;
          loadVideo(state, next);
        }
      },
      onStateChange: (event) => {
        callbacks.onPlayerStateChange?.(event);
      },
      onError: () => {
        callbacks.onPlayerError?.();
      },
    },
  });

  state.probePlayer = new YT.Player(elements.playlistProbe, {
    width: "1",
    height: "1",
    videoId: defaultVideoId,
    host: "https://www.youtube-nocookie.com",
    playerVars: {
      autoplay: 0,
      controls: 0,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      mute: 1,
      ...(origin ? { origin } : {}),
    },
    events: {
      onReady: () => {
        state.probeReady = true;
        callbacks.onProbeReady?.();
      },
    },
  });
};

export const waitForYouTube = (state, onReady) => {
  const startedAt = Date.now();
  const tick = () => {
    if (state.ytInitDone) {
      return;
    }
    if (window.YT && window.YT.Player) {
      onReady();
      return;
    }
    if (Date.now() - startedAt > 10000) {
      state.ytApiFailed = true;
      onReady();
      return;
    }
    setTimeout(tick, 250);
  };
  tick();
};

