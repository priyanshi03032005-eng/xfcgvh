import { getElements } from "./dom.js";
import { createState } from "./state.js";
import * as ui from "./ui.js";
import { buildActiveChannels, currentChannel } from "./channels.js";
import {
  applyVolumeToPlayer,
  initYouTubePlayers,
  loadVideo,
  stopPlayback,
  waitForYouTube,
} from "./youtube.js";
import { refreshActiveChannelsFactory, requestRefresh } from "./playlistIndex.js";

const elements = getElements();
const state = createState();

// Helpful signal for debugging deployments (e.g., missing js/ folder).
document.documentElement.dataset.appBooted = "1";

const refreshActiveChannels = refreshActiveChannelsFactory(state, elements, ui);

const applyCategoryChange = (category, checked) => {
  if (checked) {
    state.selectedCategories.add(category);
  } else {
    state.selectedCategories.delete(category);
  }
  state.channelIndex = 0;
  state.tunedVideoId = null;
  ui.updateFilters(state, elements, applyCategoryChange);
  ui.updateChannelGrid(state, elements);
  requestRefresh(state, elements, ui, state.powerOn, refreshActiveChannels);
  ui.updateScreen(state, elements);
  // Keep UI and playback in sync with the newly selected categories.
  tuneToCurrentChannel();
};

const setPower = (on) => {
  state.powerOn = on;
  if (state.powerOn) {
    requestRefresh(state, elements, ui, true, refreshActiveChannels);
  } else {
    stopPlayback(state);
    if (elements.nowPlayingTitle) {
      elements.nowPlayingTitle.textContent = "—";
    }
  }
  ui.updateScreen(state, elements);
  ui.updateChannelStatus(state, elements);
};

const cycleChannel = (direction) => {
  if (state.activeChannels.length === 0) {
    return;
  }
  state.channelIndex =
    (state.channelIndex + direction + state.activeChannels.length) %
    state.activeChannels.length;
  state.tunedVideoId = null;
  tuneToCurrentChannel();
};

const randomChannel = () => {
  if (state.activeChannels.length === 0) {
    return;
  }
  state.channelIndex = Math.floor(Math.random() * state.activeChannels.length);
  state.tunedVideoId = null;
  tuneToCurrentChannel();
};

const toggleMute = () => {
  state.muted = !state.muted;
  elements.muteBtn.textContent = state.muted ? "Unmute" : "Mute";
  ui.updateVolumeUI(state, elements);
  applyVolumeToPlayer(state);
  ui.updateChannelStatus(state, elements);
};

const adjustVolume = (delta) => {
  state.volume = Math.max(0, Math.min(100, state.volume + delta));
  state.muted = false;
  elements.muteBtn.textContent = "Mute";
  ui.updateVolumeUI(state, elements);
  applyVolumeToPlayer(state);
  ui.updateChannelStatus(state, elements);
};

const tuneToCurrentChannel = () => {
  if (!state.powerOn) {
    ui.updateScreen(state, elements);
    return;
  }

  const channel = currentChannel(state);
  if (!channel) {
    ui.updateScreen(state, elements);
    return;
  }

  ui.updateScreen(state, elements);
  if (elements.nowPlayingTitle) {
    elements.nowPlayingTitle.textContent = "Loading…";
  }

  if (!state.playerReady) {
    return;
  }

  if (state.tunedVideoId === channel.videoId) {
    return;
  }

  state.tunedVideoId = channel.videoId;
  state.errorStreak = 0;
  elements.static.style.opacity = 0.55;
  loadVideo(state, channel.videoId);
  setTimeout(() => {
    if (state.powerOn) {
      elements.static.style.opacity = 0.25;
    }
  }, 650);
};

const toggleGuide = (show) => {
  if (show) {
    elements.guide.classList.add("active");
  } else {
    elements.guide.classList.remove("active");
  }
};

const setupActions = () => {
  elements.powerBtn.addEventListener("click", () => setPower(!state.powerOn));
  elements.menuBtn.addEventListener("click", () => toggleGuide(true));
  elements.chUp.addEventListener("click", () => cycleChannel(1));
  elements.chDown.addEventListener("click", () => cycleChannel(-1));
  elements.volUp.addEventListener("click", () => adjustVolume(10));
  elements.volDown.addEventListener("click", () => adjustVolume(-10));
  elements.randomBtn.addEventListener("click", randomChannel);
  elements.muteBtn.addEventListener("click", toggleMute);
  elements.toggleGuide.addEventListener("click", () => toggleGuide(true));
  elements.closeGuide.addEventListener("click", () => toggleGuide(false));

  elements.startBtn?.addEventListener("click", () => setPower(true));
  elements.helpBtn?.addEventListener("click", () => {
    if (!elements.helpPanel) {
      return;
    }
    elements.helpPanel.open = !elements.helpPanel.open;
    if (elements.helpPanel.open) {
      elements.helpPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });

  elements.selectAll.addEventListener("click", () => {
    state.categories.forEach((category) => state.selectedCategories.add(category));
    state.channelIndex = 0;
    state.tunedVideoId = null;
    ui.updateFilters(state, elements, applyCategoryChange);
    ui.updateChannelGrid(state, elements);
    requestRefresh(state, elements, ui, state.powerOn, refreshActiveChannels);
    ui.updateScreen(state, elements);
    tuneToCurrentChannel();
  });

  elements.selectNone.addEventListener("click", () => {
    state.selectedCategories.clear();
    state.channelIndex = 0;
    state.tunedVideoId = null;
    ui.updateFilters(state, elements, applyCategoryChange);
    ui.updateChannelGrid(state, elements);
    requestRefresh(state, elements, ui, state.powerOn, refreshActiveChannels);
    ui.updateScreen(state, elements);
    tuneToCurrentChannel();
  });

  elements.guide.addEventListener("click", (event) => {
    if (event.target === elements.guide) {
      toggleGuide(false);
    }
  });

  window.addEventListener("keydown", (event) => {
    if (elements.guide.classList.contains("active")) {
      return;
    }
    if (event.key === "g" || event.key === "G") {
      toggleGuide(true);
      return;
    }
    if (event.key === "p" || event.key === "P") {
      setPower(!state.powerOn);
      return;
    }
    if (event.key === "m" || event.key === "M") {
      toggleMute();
      return;
    }
    if (event.key === "ArrowUp") {
      cycleChannel(1);
      return;
    }
    if (event.key === "ArrowDown") {
      cycleChannel(-1);
      return;
    }
    if (event.key === "+" || event.key === "=") {
      adjustVolume(10);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      adjustVolume(-10);
    }
  });
};

const init = () => {
  try {
    state.activeChannels = buildActiveChannels(state);
    ui.updateFilters(state, elements, applyCategoryChange);
    ui.updateChannelGrid(state, elements);
    ui.updateVolumeUI(state, elements);
    setupActions();
    ui.updateScreen(state, elements);
    ui.updateChannelStatus(state, elements);
  } catch (error) {
    // If anything goes wrong during boot, show a visible status instead of failing silently.
    const msg = error instanceof Error ? error.message : String(error);
    if (elements.channelStatus) {
      elements.channelStatus.textContent = `App error: ${msg}`;
    }
  }
};

init();

// YouTube init
const attachYouTube = () => {
  initYouTubePlayers(state, elements, {
    onPlayerReady: () => {
      ui.updateVolumeUI(state, elements);
      applyVolumeToPlayer(state);
      tuneToCurrentChannel();
    },
    onProbeReady: () => {
      if (state.powerOn || state.refreshNeeded) {
        requestRefresh(state, elements, ui, state.powerOn, refreshActiveChannels);
      }
      ui.updateChannelGrid(state, elements);
      ui.updateChannelStatus(state, elements);
      ui.updateScreen(state, elements);
    },
    onPlayerStateChange: (event) => {
      if (event.data === YT.PlayerState.PLAYING) {
        state.errorStreak = 0;
        elements.static.style.opacity = 0.25;
        if (elements.nowPlayingTitle && state.player?.getVideoData) {
          const title = state.player.getVideoData()?.title;
          elements.nowPlayingTitle.textContent = title && title.trim().length > 0 ? title : "—";
        }
      }
    },
    onPlayerError: () => {
      if (!state.powerOn || state.activeChannels.length === 0) {
        return;
      }
      state.errorStreak += 1;
      elements.channelStatus.textContent = "Embed blocked (skipping...)";

      const maxSkips = Math.min(state.activeChannels.length, 20);
      if (state.errorStreak >= maxSkips) {
        elements.channelStatus.textContent =
          "Many videos blocked by embed. Try other playlists.";
        return;
      }
      setTimeout(() => {
        cycleChannel(1);
      }, 700);
    },
  });
};

window.onYouTubeIframeAPIReady = attachYouTube;
waitForYouTube(state, attachYouTube);
