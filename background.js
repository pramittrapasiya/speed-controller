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

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  const missingSettings = {};

  Object.entries(DEFAULT_SETTINGS).forEach(([key, value]) => {
    if (stored[key] === undefined) {
      missingSettings[key] = value;
    }
  });

  if (Object.keys(missingSettings).length > 0) {
    await chrome.storage.local.set(missingSettings);
  }
});
