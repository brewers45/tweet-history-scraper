chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "downloadCsv") {
    chrome.downloads.download(
      {
        url: message.dataUrl,
        filename: message.filename,
        saveAs: true,
      },
      () => sendResponse({ success: true })
    );
    return true;
  }
});
