const PRESET_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 8, 10, 16];

const currentSpeedElement = document.getElementById("currentSpeed");
const statusBadge = document.getElementById("statusBadge");
const speedGrid = document.getElementById("speedGrid");
const customSpeedInput = document.getElementById("customSpeed");
const applyButton = document.getElementById("applyButton");
const resetButton = document.getElementById("resetButton");
const optionsButton = document.getElementById("optionsButton");

let currentSpeed = 1;
let maxSpeed = 16;

const formatSpeed = (speed) => Number(speed).toFixed(2);

const setStatus = (text, isWarning = false) => {
  statusBadge.textContent = text;
  statusBadge.classList.toggle("warning", isWarning);
};

const SUPPORTED_SITE_PATTERN = /^https:\/\/([a-z0-9-]+\.)?(youtube|instagram)\.com\//i;

const queryActiveSupportedTab = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !SUPPORTED_SITE_PATTERN.test(tab.url)) {
    return null;
  }
  return tab;
};

const sendToContent = async (message) => {
  const tab = await queryActiveSupportedTab();
  if (!tab) {
    throw new Error("Open supported site");
  }

  return chrome.tabs.sendMessage(tab.id, {
    source: "youtube-speed-master",
    ...message
  });
};

const updateDisplay = (speed) => {
  currentSpeed = Number(speed) || 1;
  currentSpeedElement.textContent = `${formatSpeed(currentSpeed)}x`;
  customSpeedInput.value = String(Number(currentSpeed.toFixed(2)));

  document.querySelectorAll(".speed-button").forEach((button) => {
    const speedValue = Number(button.dataset.speed);
    button.classList.toggle("active", Math.abs(speedValue - currentSpeed) < 0.001);
  });
};

const applySpeed = async (speed) => {
  const numericSpeed = Number(speed);
  if (!Number.isFinite(numericSpeed) || numericSpeed < 0.1 || numericSpeed > maxSpeed) {
    setStatus(`0.1-${maxSpeed}x`, true);
    return;
  }

  try {
    const response = await sendToContent({ type: "SET_SPEED", speed: numericSpeed });
    updateDisplay(response?.speed || numericSpeed);
    setStatus("Applied");
  } catch (error) {
    setStatus(error.message || "Unavailable", true);
  }
};

const buildSpeedButtons = () => {
  const fragment = document.createDocumentFragment();

  PRESET_SPEEDS.forEach((speed) => {
    const button = document.createElement("button");
    button.className = "speed-button";
    button.type = "button";
    button.dataset.speed = String(speed);
    button.textContent = `${speed}x`;
    button.addEventListener("click", () => applySpeed(speed));
    fragment.appendChild(button);
  });

  speedGrid.appendChild(fragment);
};

const loadStatus = async () => {
  try {
    const stored = await chrome.storage.local.get(["maxSpeed"]);
    maxSpeed = Number(stored.maxSpeed) || 16;
    customSpeedInput.max = String(maxSpeed);

    const response = await sendToContent({ type: "GET_STATUS" });
    updateDisplay(response?.speed || 1);
    setStatus(response?.hasVideo ? "Ready" : "Waiting");
  } catch (error) {
    const stored = await chrome.storage.local.get(["lastSpeed", "maxSpeed"]);
    maxSpeed = Number(stored.maxSpeed) || 16;
    updateDisplay(stored.lastSpeed || 1);
    setStatus(error.message || "Open YouTube or Instagram", true);
  }
};

applyButton.addEventListener("click", () => applySpeed(customSpeedInput.value));
customSpeedInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    applySpeed(customSpeedInput.value);
  }
});
resetButton.addEventListener("click", () => applySpeed(1));
optionsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());

buildSpeedButtons();
loadStatus();
