// Observe only the visible stop control. Never read messages, credentials or network traffic.
(async () => {
  const { threadFromUrl } = await import(chrome.runtime.getURL('thread.mjs'));
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('popup.html') ||
        message?.type !== 'observe-progress' || !message.thread ||
        threadFromUrl(location.href) !== message.thread) return false;
    const busy = [...document.querySelectorAll('[data-testid="stop-button"]')]
      .some(button => button.getBoundingClientRect().height > 0);
    respond({ busy });
    return false;
  });
})().catch(() => {});
