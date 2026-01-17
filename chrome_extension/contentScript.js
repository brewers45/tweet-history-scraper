(() => {
  const state = {
    active: false,
    tweets: new Map(),
    scrollInterval: null,
    observer: null,
    autoScroll: true,
    helperButton: null,
    keywords: [],
  };

  const SELECTORS = {
    tweetArticle: 'article[data-testid="tweet"]',
    tweetLink: 'a[href*="/status/"][role="link"]',
    tweetText: 'div[data-testid="tweetText"]',
  };

  const csvEscape = (value) => {
    const str = value == null ? '' : String(value);
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  };

  const extractTweets = () => {
    const articles = document.querySelectorAll(SELECTORS.tweetArticle);
    articles.forEach((article) => {
      if (!(article instanceof HTMLElement)) return;
      const linkEl = article.querySelector(SELECTORS.tweetLink);
      const textEl = article.querySelector(SELECTORS.tweetText);
      const timeEl = article.querySelector('time');

      if (!linkEl || !timeEl) return;

      const url = linkEl.href.split('?')[0];
      const match = url.match(/status\/(\d+)/);
      const tweetId = match ? match[1] : null;
      if (!tweetId) return;

      const text = textEl ? textEl.innerText.replace(/\s+/g, ' ').trim() : '';
      const timestamp = timeEl.getAttribute('datetime') || '';

      if (!matchesKeywords(text)) return;

      if (!state.tweets.has(tweetId)) {
        state.tweets.set(tweetId, {
          id: tweetId,
          text,
          timestamp,
          url,
        });
      }
    });
  };

  const startObserver = () => {
    if (state.observer) return;
    state.observer = new MutationObserver(() => {
      if (state.active) {
        extractTweets();
      }
      ensureDeleteHelper();
    });
    state.observer.observe(document.body, { childList: true, subtree: true });
  };

  const stopObserver = () => {
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
  };

  const startScrolling = () => {
    if (state.scrollInterval) return;
    state.scrollInterval = window.setInterval(() => {
      window.scrollBy(0, window.innerHeight * 0.9);
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 1000) {
        window.scrollTo(0, document.body.scrollHeight);
      }
    }, 1500);
  };

  const stopScrolling = () => {
    if (state.scrollInterval) {
      clearInterval(state.scrollInterval);
      state.scrollInterval = null;
    }
  };

  const normalizeKeywords = (keywords = []) =>
    keywords
      .map((kw) => kw.trim().toLowerCase())
      .filter((kw, index, arr) => kw && arr.indexOf(kw) === index);

  const matchesKeywords = (text = '') => {
    if (!state.keywords.length) return true;
    const haystack = text.toLowerCase();
    return state.keywords.some((kw) => haystack.includes(kw));
  };

  const setKeywords = (keywords = [], pruneExisting = false) => {
    state.keywords = normalizeKeywords(keywords);
    if (pruneExisting && state.tweets.size && state.keywords.length) {
      for (const [id, tweet] of state.tweets) {
        if (!matchesKeywords(tweet.text)) {
          state.tweets.delete(id);
        }
      }
    }
  };

  const startScrape = ({ autoScroll = true, keywords = null } = {}) => {
    if (state.active) {
      return { alreadyRunning: true, count: state.tweets.size };
    }
    state.active = true;
    state.autoScroll = autoScroll;
    if (Array.isArray(keywords)) {
      setKeywords(keywords, true);
    }
    extractTweets();
    startObserver();
    if (state.autoScroll) {
      startScrolling();
    }
    return { started: true, count: state.tweets.size };
  };

  const stopScrape = () => {
    state.active = false;
    stopObserver();
    stopScrolling();
    return { stopped: true, count: state.tweets.size };
  };

  const isTweetDetailPage = () => /\/status\/(\d+)/.test(location.pathname);

  const removeDeleteHelper = () => {
    if (state.helperButton) {
      state.helperButton.remove();
      state.helperButton = null;
    }
  };

  const clickWithDelay = (selector, delay = 200) =>
    new Promise((resolve) => {
      setTimeout(() => {
        const element = document.querySelector(selector);
        if (element instanceof HTMLElement) {
          element.click();
          resolve(true);
        } else {
          resolve(false);
        }
      }, delay);
    });

  const triggerDeleteFlow = async () => {
    const button = state.helperButton;
    if (!button) return;
    button.disabled = true;
    button.textContent = 'Opening…';

    const caretClicked = await clickWithDelay('[data-testid="caret"]', 50);
    if (!caretClicked) {
      button.textContent = 'More menu not found';
      button.disabled = false;
      return;
    }

    const deleteClicked = await clickWithDelay('[data-testid="tweetDeleteAction"]', 250);
    if (!deleteClicked) {
      // fallback: search menu items containing text "Delete"
      const menuItem = Array.from(
        document.querySelectorAll('[role="menuitem"]')
      ).find((item) => item.textContent?.toLowerCase().includes('delete'));
      if (menuItem instanceof HTMLElement) {
        menuItem.click();
      } else {
        button.textContent = 'Delete action not found';
        button.disabled = false;
        return;
      }
    }

    const confirmed = await clickWithDelay('[data-testid="confirmationSheetConfirm"]', 300);
    if (confirmed) {
      button.textContent = 'Deletion requested';
    } else {
      button.textContent = 'Confirm button missing';
    }
    setTimeout(() => {
      button.textContent = 'Delete this tweet';
      button.disabled = false;
    }, 1500);
  };

  const ensureDeleteHelper = () => {
    if (!isTweetDetailPage()) {
      removeDeleteHelper();
      return;
    }

    if (state.helperButton) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Delete this tweet';
    button.id = 'tweet-delete-helper';
    button.style.position = 'fixed';
    button.style.bottom = '24px';
    button.style.right = '24px';
    button.style.padding = '12px 18px';
    button.style.borderRadius = '999px';
    button.style.border = 'none';
    button.style.fontSize = '15px';
    button.style.fontWeight = '600';
    button.style.background = 'linear-gradient(135deg, #fb7185, #f43f5e)';
    button.style.color = '#fff';
    button.style.boxShadow = '0 10px 25px rgba(244, 63, 94, 0.35)';
    button.style.cursor = 'pointer';
    button.style.zIndex = '2147483647';
    button.style.fontFamily = 'inherit';
    button.addEventListener('click', triggerDeleteFlow);

    document.body.appendChild(button);
    state.helperButton = button;
  };

  const observeUrlChanges = () => {
    let lastPath = location.pathname;
    setInterval(() => {
      if (location.pathname !== lastPath) {
        lastPath = location.pathname;
        ensureDeleteHelper();
      }
    }, 500);
  };

  ensureDeleteHelper();
  observeUrlChanges();

  const buildCsv = () => {
    const rows = [['created_at', 'text', 'tweet_url']];
    const items = Array.from(state.tweets.values());
    items.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    items.forEach((item) => {
      rows.push([item.timestamp, item.text, item.url]);
    });
    return rows.map((row) => row.map(csvEscape).join(',')).join('\n');
  };

  const exportCsv = (sendResponse) => {
    if (!state.tweets.size) {
      sendResponse({ success: false, message: 'No tweets collected yet.' });
      return;
    }
    const csv = buildCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const reader = new FileReader();
    reader.onloadend = () => {
      chrome.runtime.sendMessage(
        {
          type: 'downloadCsv',
          dataUrl: reader.result,
          filename: `tweets_${Date.now()}.csv`,
        },
        () => {
          sendResponse({ success: true, count: state.tweets.size });
        }
      );
    };
    reader.readAsDataURL(blob);
  };

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message?.type) {
      case 'startScrape':
        sendResponse(
          startScrape({
            autoScroll: message.autoScroll !== false,
            keywords: message.keywords,
          })
        );
        break;
      case 'stopScrape':
        sendResponse(stopScrape());
        break;
      case 'getStatus':
        sendResponse({
          active: state.active,
          count: state.tweets.size,
          keywords: state.keywords,
        });
        break;
      case 'exportCsv':
        exportCsv(sendResponse);
        return true;
      case 'clearTweets':
        state.tweets.clear();
        sendResponse({ cleared: true });
        break;
      case 'updateKeywords':
        setKeywords(message.keywords || [], true);
        sendResponse({ keywords: state.keywords, count: state.tweets.size });
        break;
      default:
        break;
    }
    return true;
  });
})();
