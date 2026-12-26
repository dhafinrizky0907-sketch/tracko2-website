chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.kind !== 'request' || !sender.url || sender.frameId !== 0) return false;
  const url = new URL(sender.url);
  const app = url.origin === 'https://chatgpt.com' ? 'chatgpt'
    : url.origin === 'https://gemini.google.com' && /^\/app(?:\/|$)/.test(url.pathname) ? 'gemini' : null;
  if (!app) return false;

  chrome.runtime.sendNativeMessage('id.tracko2.windows', { app }, result => {
    if (chrome.runtime.lastError || !result?.ok) {
      chrome.action.setBadgeText({ text: '!' });
      respond({ ok: false });
      return;
    }
    chrome.action.setBadgeText({ text: '' });
    respond({ ok: true });
  });
  return true;
});
