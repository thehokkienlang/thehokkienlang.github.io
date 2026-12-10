"use strict";
/* Close (×) buttons for every local editor message. The editor server injects this script and
   editor_messages.css into every editor page; pages opt in through markup:

   - data-closable-message        A message line whose code replaces its text (notice bars, save
                                  feedback). A new message shows it again after a close. The same
                                  text re-sent within REPEAT_MS of the last one (a job that polls)
                                  stays closed, unless the user clicked or pressed Enter or Space
                                  elsewhere in between: that message answers their new action.
   - data-closable-message="panel" A box whose children change (publish progress, reminders).
                                  Only its page showing it again (hidden = false) reopens it.
   - data-closable-message="dialog" A dialog. The × does what Escape does: it fires "cancel", and
                                  closes the dialog unless the page handles that event.
   - class="editor-message-close" An existing close button, drawn as the same ×.

   Closing only hides the message. It never cancels the save, publish or refresh it reports. */
(root => {
  const REPEAT_MS = 2000;

  // What a message line does after its page changes it. dismissed: {text, at} or null.
  // resent: the page wrote the line's text again. Returns the new dismissed state and whether
  // the line must be hidden or shown.
  function afterChange(dismissed, {text, resent, now}) {
    if (!dismissed) return {dismissed: null, action: null};
    if (!text) return {dismissed: null, action: null};
    if (!resent) return {dismissed, action: null};
    if (text === dismissed.text && now - dismissed.at < REPEAT_MS) return {dismissed: {text, at: now}, action: 'hide'};
    return {dismissed: null, action: 'show'};
  }

  const api = {REPEAT_MS, afterChange};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;
  root.TangliengimEditorMessages = api;

  const ready = new WeakSet();

  function closeButton(label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'editor-message-close is-floating';
    button.setAttribute('aria-label', label);
    button.title = label;
    return button;
  }

  function messageText(element) { return (element.textContent || '').trim(); }

  function setupLine(element) {
    const button = closeButton(element.dataset.closeLabel || 'Close message');
    let dismissed = null;
    button.addEventListener('click', () => {
      dismissed = {text: messageText(element), at: Date.now()};
      element.hidden = true;
    });
    element.append(button);
    const userActed = event => {
      if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
      if (dismissed && !element.contains(event.target)) dismissed = null;
    };
    document.addEventListener('pointerdown', userActed, true);
    document.addEventListener('keydown', userActed, true);
    // Setting textContent removes the button; put it back and decide whether the line shows.
    new MutationObserver(records => {
      if (button.parentNode !== element) element.append(button);
      const resent = records.some(record => record.type === 'characterData' ||
        record.target === element && [...record.addedNodes].some(node => node !== button));
      const result = afterChange(dismissed, {text: messageText(element), resent, now: Date.now()});
      dismissed = result.dismissed;
      if (result.action === 'hide' && !element.hidden) element.hidden = true;
      if (result.action === 'show' && element.hidden) element.hidden = false;
    }).observe(element, {childList: true, characterData: true, subtree: true});
  }

  function setupPanel(element) {
    const button = closeButton(element.dataset.closeLabel || 'Close');
    button.addEventListener('click', () => { element.hidden = true; });
    element.append(button);
    new MutationObserver(() => {
      if (button.parentNode !== element) element.append(button);
    }).observe(element, {childList: true});
  }

  function setupDialog(dialog) {
    const button = closeButton(dialog.dataset.closeLabel || 'Close');
    button.addEventListener('click', () => {
      const cancel = new Event('cancel', {cancelable: true});
      if (dialog.dispatchEvent(cancel) && dialog.open) dialog.close();
    });
    dialog.append(button);
  }

  function setup(element) {
    if (ready.has(element)) return;
    ready.add(element);
    const kind = element.getAttribute('data-closable-message');
    if (kind === 'dialog' || element.tagName === 'DIALOG') setupDialog(element);
    else if (kind === 'panel') setupPanel(element);
    else setupLine(element);
  }

  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches('[data-closable-message]')) setup(node);
    node.querySelectorAll('[data-closable-message]').forEach(setup);
  }

  scan(document.documentElement);
  // Some messages are built after the page loads, such as the "Add to dictionary" prompt.
  new MutationObserver(records => {
    for (const record of records) record.addedNodes.forEach(scan);
  }).observe(document.documentElement, {childList: true, subtree: true});
})(typeof window !== 'undefined' ? window : globalThis);
