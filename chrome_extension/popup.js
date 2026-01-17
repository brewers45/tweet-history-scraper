const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const exportBtn = document.getElementById('exportBtn');
const clearBtn = document.getElementById('clearBtn');
const statusEl = document.getElementById('status');
const autoScrollToggle = document.getElementById('autoScrollToggle');
const keywordsInput = document.getElementById('keywordsInput');

const sendMessageToTab = async (message) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('No active tab');
  return chrome.tabs.sendMessage(tab.id, message);
};

const parseKeywords = (value = '') =>
  value
    .split(/[,\n]/)
    .map((kw) => kw.trim())
    .filter((kw, index, arr) => kw && arr.indexOf(kw) === index);

const updateStatus = async () => {
  try {
    const response = await sendMessageToTab({ type: 'getStatus' });
    if (!response) return;
    statusEl.textContent = response.active
      ? `Scraping… collected ${response.count} tweets`
      : `Idle. Collected ${response.count || 0} tweets.`;
    stopBtn.disabled = !response.active;
    exportBtn.disabled = response.count === 0;
    clearBtn.disabled = response.count === 0;
    if (response.keywords?.length) {
      statusEl.textContent += `\nFilters: ${response.keywords.join(', ')}`;
    }
  } catch (error) {
    statusEl.textContent = 'Open a Twitter/X profile tab first.';
    startBtn.disabled = true;
    stopBtn.disabled = true;
    exportBtn.disabled = true;
    clearBtn.disabled = true;
  }
};

startBtn.addEventListener('click', async () => {
  startBtn.disabled = true;
  try {
    const keywords = parseKeywords(keywordsInput.value);
    const response = await sendMessageToTab({
      type: 'startScrape',
      autoScroll: autoScrollToggle.checked,
      keywords,
    });
    if (response?.alreadyRunning) {
      statusEl.textContent = `Already running. Collected ${response.count} tweets.`;
    } else {
      statusEl.textContent = `Scraping started. Collected ${response?.count || 0} tweets.`;
    }
    chrome.storage.local.set({ keywords });
    stopBtn.disabled = false;
  } catch (error) {
    statusEl.textContent = 'Failed to start. Is the right tab active?';
  } finally {
    startBtn.disabled = false;
    updateStatus();
  }
});

stopBtn.addEventListener('click', async () => {
  try {
    const response = await sendMessageToTab({ type: 'stopScrape' });
    statusEl.textContent = `Stopped. Total ${response?.count || 0} tweets.`;
  } finally {
    stopBtn.disabled = true;
    updateStatus();
  }
});

exportBtn.addEventListener('click', async () => {
  exportBtn.disabled = true;
  try {
    const response = await sendMessageToTab({ type: 'exportCsv' });
    if (response?.success) {
      statusEl.textContent = `CSV download started with ${response.count} tweets.`;
    } else {
      statusEl.textContent = response?.message || 'No tweets to export yet.';
    }
  } finally {
    updateStatus();
  }
});

clearBtn.addEventListener('click', async () => {
  await sendMessageToTab({ type: 'clearTweets' });
  statusEl.textContent = 'Cleared in-memory tweets.';
  updateStatus();
});

autoScrollToggle.addEventListener('change', () => {
  chrome.storage.local.set({ autoScrollEnabled: autoScrollToggle.checked });
});

const pushKeywordsToContentScript = async (keywords) => {
  try {
    await sendMessageToTab({ type: 'updateKeywords', keywords });
  } catch (error) {
    // ignore if not on a twitter tab
  }
};

const handleKeywordChange = () => {
  const keywords = parseKeywords(keywordsInput.value);
  chrome.storage.local.set({ keywords });
  pushKeywordsToContentScript(keywords);
};

keywordsInput.addEventListener('blur', handleKeywordChange);
keywordsInput.addEventListener('keyup', (event) => {
  if (event.key === 'Enter' && event.metaKey) {
    handleKeywordChange();
  }
});

const loadSettings = async () => {
  const data = await chrome.storage.local.get(['autoScrollEnabled', 'keywords']);
  if (typeof data.autoScrollEnabled === 'boolean') {
    autoScrollToggle.checked = data.autoScrollEnabled;
  }
  if (Array.isArray(data.keywords)) {
    keywordsInput.value = data.keywords.join(', ');
  }
};

loadSettings().then(updateStatus);
