(() => {
  const chatgpt = location.hostname === 'chatgpt.com';
  const editor = chatgpt ? '#prompt-textarea' : 'rich-textarea [contenteditable="true"]';
  const send = chatgpt ? 'button[data-testid="send-button"]' : 'button.send-button';
  let pending = false;

  function record(event, button) {
    if (!event.isTrusted || !button || button.disabled ||
        button.getAttribute('aria-disabled') === 'true' ||
        !document.querySelector(editor) || pending) return;
    pending = true;
    chrome.runtime.sendMessage({ kind: 'request' }).catch(() => {}).finally(() => {
      setTimeout(() => { pending = false; }, 300);
    });
  }

  document.addEventListener('click', event => {
    record(event, event.target instanceof Element ? event.target.closest(send) : null);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey ||
        event.metaKey || event.isComposing || event.repeat ||
        !(event.target instanceof Element) || !event.target.closest(editor)) return;
    record(event, document.querySelector(send));
  }, true);
})();
