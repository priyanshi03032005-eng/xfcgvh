export const pad3 = (value) => String(value).padStart(3, "0");

export const isFileProtocol = () =>
  window.location && window.location.protocol === "file:";

export const getQueryParam = (url, key) => {
  if (!url || typeof url !== "string") {
    return null;
  }
  const match = url.match(new RegExp(`[?&]${key}=([^&]+)`));
  return match ? decodeURIComponent(match[1]) : null;
};

