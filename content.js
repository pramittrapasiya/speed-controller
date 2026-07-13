(() => {
  "use strict";

  const SPEED_STORAGE_KEY = "lastSpeed";
  const PREVIOUS_SPEED_KEY = "previousSpeed";
  const DEFAULT_SETTINGS = {
    defaultSpeed: 1,
    maxSpeed: 16,
    stepIncrement: 0.25,
    keyboardShortcutsEnabled: true,
    floatingOverlayEnabled: true,
    autoRestoreEnabled: true,
    lastSpeed: 1,
    previousSpeed: 1
  };

  let activeVideo = null;
  let activeSpeed = DEFAULT_SETTINGS.defaultSpeed;
  let settings = { ...DEFAULT_SETTINGS };
  let overlayElement = null;
  let overlayTimeoutId = null;
  let videoSearchTimerId = null;
  let navigationPollTimerId = null;
  let navigationUrl = location.href;
  let observer = null;

  const storage = {
    get(keys) {
      return new Promise((resolve) => {
        chrome.storage.local.get(keys, resolve);
      });
    },
    set(values) {
      return new Promise((resolve) => {
        chrome.storage.local.set(values, resolve);
      });
    }
  };

  const clampSpeed = (value) => {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) {
      return settings.defaultSpeed;
    }

    const maxSpeed = Number(settings.maxSpeed) || DEFAULT_SETTINGS.maxSpeed;
    return Math.min(Math.max(numericValue, 0.1), Math.min(maxSpeed, 16));
  };

  const formatSpeed = (speed) => Number(speed).toFixed(2);

  const readSettings = async () => {
    try {
      const stored = await storage.get(Object.keys(DEFAULT_SETTINGS));
      settings = { ...DEFAULT_SETTINGS, ...stored };
      activeSpeed = clampSpeed(settings.lastSpeed ?? settings.defaultSpeed);
      return settings;
    } catch (error) {
      settings = { ...DEFAULT_SETTINGS };
      return settings;
    }
  };

  const persistSpeed = async (speed, previousSpeed = activeSpeed) => {
    try {
      await storage.set({
        [SPEED_STORAGE_KEY]: speed,
        [PREVIOUS_SPEED_KEY]: previousSpeed
      });
    } catch (error) {
      // Storage failures should not break playback controls.
    }
  };

  const findVideos = () => Array.from(document.querySelectorAll("video.html5-main-video, video"));

  const getVideoVisibilityScore = (video) => {
    if (!video || !video.isConnected) {
      return -1;
    }

    const rect = video.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

    if (rect.width <= 0 || rect.height <= 0) {
      return -1;
    }

    const visibleWidth = Math.max(0, Math.min(rect.right, viewportWidth) - Math.max(rect.left, 0));
    const visibleHeight = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
    const visibleArea = visibleWidth * visibleHeight;
    const videoArea = rect.width * rect.height;
    const visibilityRatio = videoArea > 0 ? visibleArea / videoArea : 0;
    const playingBonus = video.paused ? 0 : 2;
    const sourceBonus = video.currentSrc || video.src ? 0.5 : 0;

    return visibilityRatio + playingBonus + sourceBonus;
  };

  const findVideo = () => {
    const videos = findVideos();
    if (videos.length === 0) {
      return null;
    }

    return videos
      .map((video) => ({ video, score: getVideoVisibilityScore(video) }))
      .sort((a, b) => b.score - a.score)[0]?.video || videos[0];
  };

  const showOverlay = (speed) => {
    if (!settings.floatingOverlayEnabled) {
      return;
    }

    if (!overlayElement) {
      overlayElement = document.createElement("div");
      overlayElement.id = "youtube-speed-master-overlay";
      overlayElement.setAttribute("role", "status");
      overlayElement.setAttribute("aria-live", "polite");
      overlayElement.addEventListener("dblclick", () => {
        setSpeed(1, { showToast: true, save: true });
      });
      document.documentElement.appendChild(overlayElement);
    }

    overlayElement.textContent = `> ${formatSpeed(speed)}x`;
    overlayElement.classList.add("visible");

    window.clearTimeout(overlayTimeoutId);
    overlayTimeoutId = window.setTimeout(() => {
      if (overlayElement) {
        overlayElement.classList.remove("visible");
      }
    }, 1000);
  };

  const injectOverlayStyles = () => {
    if (document.getElementById("youtube-speed-master-style")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "youtube-speed-master-style";
    style.textContent = `
      #youtube-speed-master-overlay {
        position: fixed;
        top: 24px;
        right: 24px;
        z-index: 2147483647;
        min-width: 108px;
        padding: 12px 18px;
        border-radius: 14px;
        background: rgba(12, 14, 18, 0.94);
        color: #ffffff;
        font-family: Inter, Roboto, Arial, sans-serif;
        font-size: 22px;
        font-weight: 800;
        letter-spacing: 0;
        line-height: 1;
        text-align: center;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.35), inset 0 0 0 1px rgba(255, 255, 255, 0.12);
        opacity: 0;
        transform: translateY(-8px) scale(0.98);
        pointer-events: auto;
        transition: opacity 160ms ease, transform 160ms ease;
        user-select: none;
      }

      #youtube-speed-master-overlay.visible {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    `;
    document.documentElement.appendChild(style);
  };

  const applySpeedToVideo = (video, speed) => {
    if (!video) {
      return false;
    }

    const nextSpeed = clampSpeed(speed);
    video.playbackRate = nextSpeed;
    activeVideo = video;
    activeSpeed = nextSpeed;
    return true;
  };

  const applySpeedToAvailableVideos = (speed) => {
    const videos = findVideos();
    const preferredVideo = findVideo();

    videos.forEach((video) => {
      bindVideoEvents(video);
      video.playbackRate = clampSpeed(speed);
    });

    if (preferredVideo) {
      activeVideo = preferredVideo;
      activeSpeed = clampSpeed(speed);
      return true;
    }

    return false;
  };

  const setSpeed = async (speed, options = {}) => {
    const { showToast = true, save = true } = options;
    await readSettings();

    const previousSpeed = activeSpeed;
    const nextSpeed = clampSpeed(speed);
    const video = findVideo() || activeVideo;

    if (applySpeedToAvailableVideos(nextSpeed) || applySpeedToVideo(video, nextSpeed)) {
      if (save) {
        await persistSpeed(nextSpeed, previousSpeed);
      }
      if (showToast) {
        showOverlay(nextSpeed);
      }
      return { ok: true, speed: nextSpeed };
    }

    retryUntilVideoAvailable(nextSpeed, showToast, save);
    return { ok: false, speed: nextSpeed };
  };

  const retryUntilVideoAvailable = (speed, showToast = false, save = false) => {
    window.clearInterval(videoSearchTimerId);

    let attempts = 0;
    videoSearchTimerId = window.setInterval(async () => {
      attempts += 1;
      const video = findVideo();

      if (video) {
        window.clearInterval(videoSearchTimerId);
        videoSearchTimerId = null;
        await setSpeed(speed, { showToast, save });
      }

      if (attempts >= 60) {
        window.clearInterval(videoSearchTimerId);
        videoSearchTimerId = null;
      }
    }, 250);
  };

  const restoreSavedSpeed = async () => {
    await readSettings();

    if (!settings.autoRestoreEnabled) {
      return;
    }

    const speedToRestore = clampSpeed(settings.lastSpeed ?? settings.defaultSpeed);
    if (applySpeedToAvailableVideos(speedToRestore)) {
      return;
    }

    retryUntilVideoAvailable(speedToRestore, false, false);
  };

  const changeBy = async (amount) => {
    const currentSpeed = activeVideo?.playbackRate || activeSpeed || settings.defaultSpeed;
    return setSpeed(currentSpeed + amount, { showToast: true, save: true });
  };

  const resetSpeed = () => setSpeed(1, { showToast: true, save: true });

  const togglePreviousSpeed = async () => {
    await readSettings();
    const currentSpeed = activeVideo?.playbackRate || activeSpeed || 1;
    const previousSpeed = clampSpeed(settings.previousSpeed || settings.defaultSpeed);
    const nextSpeed = Math.abs(currentSpeed - 1) < 0.001 ? previousSpeed : 1;
    return setSpeed(nextSpeed, { showToast: true, save: true });
  };

  const isEditableTarget = (target) => {
    const element = target instanceof Element ? target : null;
    if (!element) {
      return false;
    }

    const tagName = element.tagName.toLowerCase();
    return element.isContentEditable || tagName === "input" || tagName === "textarea" || tagName === "select";
  };

  const handleKeyboard = (event) => {
    if (!settings.keyboardShortcutsEnabled || !event.altKey || event.ctrlKey || event.metaKey || isEditableTarget(event.target)) {
      return;
    }

    const key = event.key;
    if (key === "]") {
      event.preventDefault();
      changeBy(event.shiftKey ? 1 : Number(settings.stepIncrement || 0.25));
    } else if (key === "[") {
      event.preventDefault();
      changeBy(event.shiftKey ? -1 : -Number(settings.stepIncrement || 0.25));
    } else if (key === "0" && !event.shiftKey) {
      event.preventDefault();
      resetSpeed();
    }
  };

  const handleWheel = (event) => {
    if (!event.shiftKey || !activeVideo) {
      return;
    }

    event.preventDefault();
    const direction = event.deltaY < 0 ? 1 : -1;
    changeBy(direction * Number(settings.stepIncrement || 0.25));
  };

  const handleMouseDown = (event) => {
    if (event.button === 1 && activeVideo) {
      event.preventDefault();
      togglePreviousSpeed();
    }
  };

  const bindVideoEvents = (video) => {
    if (!video || video.dataset.youtubeSpeedMasterBound === "true") {
      return;
    }

    video.dataset.youtubeSpeedMasterBound = "true";
    video.addEventListener("wheel", handleWheel, { passive: false });
    video.addEventListener("mousedown", handleMouseDown);
    video.addEventListener("ratechange", () => {
      if (video.playbackRate !== activeSpeed) {
        activeSpeed = clampSpeed(video.playbackRate);
      }
    });
  };

  const scanForVideo = async () => {
    const videos = findVideos();
    videos.forEach(bindVideoEvents);

    const video = findVideo();
    if (video && video !== activeVideo) {
      activeVideo = video;
      await restoreSavedSpeed();
    }
  };

  const handleNavigation = () => {
    if (navigationUrl === location.href) {
      scanForVideo();
      return;
    }

    navigationUrl = location.href;
    activeVideo = null;
    retryUntilVideoAvailable(settings.lastSpeed || settings.defaultSpeed, false, false);
  };

  const listenForStorageChanges = () => {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") {
        return;
      }

      Object.keys(changes).forEach((key) => {
        settings[key] = changes[key].newValue;
      });

      if (changes.maxSpeed && activeSpeed > changes.maxSpeed.newValue) {
        setSpeed(changes.maxSpeed.newValue, { showToast: true, save: true });
      }
    });
  };

  const listenForPopupMessages = () => {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || message.source !== "youtube-speed-master") {
        return false;
      }

      (async () => {
        if (message.type === "GET_STATUS") {
          await readSettings();
          await scanForVideo();
          sendResponse({
            ok: true,
            speed: activeVideo?.playbackRate || activeSpeed,
            hasVideo: Boolean(activeVideo),
            settings
          });
          return;
        }

        if (message.type === "SET_SPEED") {
          const result = await setSpeed(message.speed, { showToast: true, save: true });
          sendResponse(result);
          return;
        }

        if (message.type === "RESET_SPEED") {
          const result = await resetSpeed();
          sendResponse(result);
          return;
        }

        sendResponse({ ok: false });
      })();

      return true;
    });
  };

  const observePageChanges = () => {
    observer = new MutationObserver(() => {
      handleNavigation();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    window.addEventListener("yt-navigate-finish", handleNavigation);
    window.addEventListener("popstate", handleNavigation);
    window.clearInterval(navigationPollTimerId);
    navigationPollTimerId = window.setInterval(handleNavigation, 1000);
  };

  const listenForHistoryChanges = () => {
    const notifyNavigation = () => {
      window.setTimeout(handleNavigation, 50);
    };

    ["pushState", "replaceState"].forEach((methodName) => {
      const originalMethod = history[methodName];
      if (typeof originalMethod !== "function") {
        return;
      }

      history[methodName] = function patchedHistoryMethod(...args) {
        const result = originalMethod.apply(this, args);
        notifyNavigation();
        return result;
      };
    });
  };

  const init = async () => {
    injectOverlayStyles();
    await readSettings();
    listenForStorageChanges();
    listenForPopupMessages();
    document.addEventListener("keydown", handleKeyboard, true);
    listenForHistoryChanges();
    observePageChanges();
    await scanForVideo();
    restoreSavedSpeed();
  };

  init().catch(() => {
    // Never surface extension initialization errors to the host page.
  });
})();
