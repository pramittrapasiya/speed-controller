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

const optionsForm = document.getElementById("optionsForm");
const saveStatus = document.getElementById("saveStatus");
const restoreDefaultsButton = document.getElementById("restoreDefaultsButton");

const fields = {
  defaultSpeed: document.getElementById("defaultSpeed"),
  maxSpeed: document.getElementById("maxSpeed"),
  stepIncrement: document.getElementById("stepIncrement"),
  keyboardShortcutsEnabled: document.getElementById("keyboardShortcutsEnabled"),
  floatingOverlayEnabled: document.getElementById("floatingOverlayEnabled"),
  autoRestoreEnabled: document.getElementById("autoRestoreEnabled")
};

const clamp = (value, min, max, fallback) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return fallback;
  }
  return Math.min(Math.max(numericValue, min), max);
};

const showStatus = (message) => {
  saveStatus.textContent = message;
  window.clearTimeout(showStatus.timeoutId);
  showStatus.timeoutId = window.setTimeout(() => {
    saveStatus.textContent = "";
  }, 1800);
};

const applyValuesToForm = (settings) => {
  fields.defaultSpeed.value = settings.defaultSpeed;
  fields.maxSpeed.value = settings.maxSpeed;
  fields.stepIncrement.value = settings.stepIncrement;
  fields.keyboardShortcutsEnabled.checked = Boolean(settings.keyboardShortcutsEnabled);
  fields.floatingOverlayEnabled.checked = Boolean(settings.floatingOverlayEnabled);
  fields.autoRestoreEnabled.checked = Boolean(settings.autoRestoreEnabled);
};

const readFormValues = () => {
  const maxSpeed = clamp(fields.maxSpeed.value, 0.1, 16, DEFAULT_SETTINGS.maxSpeed);
  const defaultSpeed = clamp(fields.defaultSpeed.value, 0.1, maxSpeed, DEFAULT_SETTINGS.defaultSpeed);

  return {
    defaultSpeed,
    maxSpeed,
    stepIncrement: clamp(fields.stepIncrement.value, 0.01, 4, DEFAULT_SETTINGS.stepIncrement),
    keyboardShortcutsEnabled: fields.keyboardShortcutsEnabled.checked,
    floatingOverlayEnabled: fields.floatingOverlayEnabled.checked,
    autoRestoreEnabled: fields.autoRestoreEnabled.checked
  };
};

const loadOptions = async () => {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  applyValuesToForm({ ...DEFAULT_SETTINGS, ...stored });
};

const saveOptions = async (event) => {
  event.preventDefault();
  const values = readFormValues();
  await chrome.storage.local.set(values);
  applyValuesToForm(values);
  showStatus("Options saved");
};

const restoreDefaults = async () => {
  await chrome.storage.local.set(DEFAULT_SETTINGS);
  applyValuesToForm(DEFAULT_SETTINGS);
  showStatus("Defaults restored");
};

optionsForm.addEventListener("submit", saveOptions);
restoreDefaultsButton.addEventListener("click", restoreDefaults);
loadOptions();
