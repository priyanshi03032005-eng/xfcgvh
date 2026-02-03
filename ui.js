import { pad3, isFileProtocol } from "./utils.js";
import {
  currentChannel,
  getCategoryPlaylistProgress,
  getCategoryVideoCount,
  getPlaylistLoadProgress,
} from "./channels.js";

export const setScreenMessage = (elements, title, meta) => {
  elements.screenLogo.textContent = "MY RETRO TV";
  elements.screenTitle.textContent = title;
  elements.screenMeta.textContent = meta;
  elements.screenContent.style.display = "flex";
  elements.screenContent.style.opacity = 0.75;
};

export const updateChannelStatus = (state, elements) => {
  if (!state.powerOn) {
    elements.channelStatus.textContent = "Power Off";
    return;
  }

  if (state.selectedCategories.size === 0) {
    elements.channelStatus.textContent = "Select a category";
    return;
  }

  const progress = getPlaylistLoadProgress(state);

  if (state.activeChannels.length === 0) {
    if (!state.probeReady) {
      elements.channelStatus.textContent = "Loading player...";
      return;
    }
    if (progress.total > 0 && progress.done < progress.total) {
      elements.channelStatus.textContent = `Indexing playlists ${progress.done}/${progress.total}...`;
      return;
    }
    elements.channelStatus.textContent = "No videos found for selection";
    return;
  }

  const idx =
    ((state.channelIndex % state.activeChannels.length) +
      state.activeChannels.length) %
    state.activeChannels.length;
  const channel = state.activeChannels[idx];
  const suffix =
    progress.total > 0 && progress.done < progress.total
      ? ` · indexing ${progress.done}/${progress.total}`
      : progress.failed > 0
        ? ` · some playlists blocked`
      : "";
  elements.channelStatus.textContent = `CH ${pad3(idx + 1)}/${pad3(
    state.activeChannels.length
  )} · ${channel.category}${suffix}`;
};

export const updateVolumeUI = (state, elements) => {
  const displayVolume = state.muted ? 0 : state.volume;
  elements.volumeFill.style.width = `${displayVolume}%`;
  elements.volumeValue.textContent = String(displayVolume);
};

export const updateScreen = (state, elements) => {
  if (!state.powerOn) {
    setScreenMessage(elements, "Power Off", "Press Power to begin");
    elements.static.style.opacity = 0;
    elements.screenVideo.style.opacity = 0;
    updateChannelStatus(state, elements);
    return;
  }

  if (state.ytApiFailed) {
    setScreenMessage(
      elements,
      "YouTube Blocked",
      "Disable adblock / tracking protection, and open via http://localhost:8000"
    );
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    updateChannelStatus(state, elements);
    return;
  }

  if (state.selectedCategories.size === 0) {
    setScreenMessage(elements, "No Categories", "Tick a category to watch");
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    updateChannelStatus(state, elements);
    return;
  }

  const channel = currentChannel(state);
  if (!channel) {
    if (!state.probeReady) {
      setScreenMessage(elements, "Loading...", "Preparing the player");
    } else {
      setScreenMessage(elements, "No Videos", "Try selecting more playlists");
    }
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    updateChannelStatus(state, elements);
    return;
  }

  if (!state.playerReady) {
    const hint = isFileProtocol()
      ? "Tip: open via http://localhost:8000 (not by double-clicking index.html)"
      : "Starting YouTube...";
    setScreenMessage(elements, "Loading Player...", hint);
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    updateChannelStatus(state, elements);
    return;
  }

  elements.screenContent.style.display = "none";
  elements.screenVideo.style.opacity = 1;
  updateChannelStatus(state, elements);
};

export const updateChannelGrid = (state, elements) => {
  elements.channelGrid.innerHTML = "";

  state.categories.forEach((category) => {
    const card = document.createElement("div");
    card.className = "channel-card";

    const selected = state.selectedCategories.has(category);
    const count = getCategoryVideoCount(state, category);
    const progress = getCategoryPlaylistProgress(state, category);

    let status = "No playlists";
    if (progress.total > 0 && progress.done < progress.total) {
      status = `Indexing... (${progress.done}/${progress.total})`;
    } else if (progress.total > 0 && progress.failed > 0) {
      status = `${count} videos (some playlists blocked)`;
    } else if (progress.total > 0) {
      status = `${count} videos indexed`;
    }

    card.innerHTML = `
      <strong>${category}</strong>
      <span>${selected ? "Selected" : "Not selected"}</span>
      <span>${status}</span>
    `;

    elements.channelGrid.appendChild(card);
  });
};

export const updateFilters = (state, elements, onChange) => {
  elements.filters.innerHTML = "";
  elements.headerFilters.innerHTML = "";

  state.categories.forEach((category) => {
    const label = document.createElement("label");
    label.className = "filter";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = state.selectedCategories.has(category);
    input.addEventListener("change", () => onChange(category, input.checked));
    label.appendChild(input);
    label.appendChild(document.createTextNode(category));
    elements.filters.appendChild(label);

    const headerLabel = document.createElement("label");
    const headerInput = document.createElement("input");
    headerInput.type = "checkbox";
    headerInput.checked = state.selectedCategories.has(category);
    headerInput.addEventListener("change", () =>
      onChange(category, headerInput.checked)
    );
    headerLabel.appendChild(headerInput);
    headerLabel.appendChild(document.createTextNode(category));
    elements.headerFilters.appendChild(headerLabel);
  });
};
