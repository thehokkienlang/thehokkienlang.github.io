(function (root) {
  'use strict';

  // One gesture per window, even when an editor rebuilds rows or changes focus.
  const actions = new WeakMap();
  let pending = null;
  const cancel = () => { pending = null; };
  const eligible = event => !event.defaultPrevented && !event.isComposing &&
    !event.ctrlKey && !event.altKey && !event.metaKey &&
    !event.target.readOnly && !event.target.disabled;

  function bind(control, action) {
    actions.set(control, action);
  }

  function keydown(event) {
    if (event.key === 'Shift' && event.repeat) return;
    if (event.key !== 'Shift' || pending || !eligible(event) || !actions.has(event.target)) {
      cancel();
      return;
    }
    pending = {control: event.target, code: event.code};
  }

  function keyup(event) {
    const tap = pending;
    cancel();
    if (tap && event.key === 'Shift' && !event.shiftKey && eligible(event) &&
        tap.control === event.target && tap.code === event.code) {
      actions.get(tap.control)();
    }
  }

  // Capture before the composer or a candidate menu consumes a shifted key.
  root.addEventListener?.('keydown', keydown, true);
  root.addEventListener?.('keyup', keyup, true);
  for (const type of ['blur', 'focusout', 'compositionstart', 'pointerdown']) {
    root.addEventListener?.(type, cancel, true);
  }
  root.addEventListener?.('wheel', cancel, {capture: true, passive: true});

  let notice;
  let noticeTimer;
  function showMode(control, enabled) {
    if (!notice) {
      notice = document.createElement('div');
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:10000;padding:7px 12px;border-radius:6px;background:#17383d;color:white;font:14px system-ui;pointer-events:none';
    }
    const host = control.closest('dialog[open]') || document.body;
    host.append(notice);
    const label = enabled ? 'Hangul keyboard on' : 'Hangul keyboard off';
    notice.textContent = root.TliSiteLanguage?.text(label) || label;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => notice.remove(), 1500);
  }

  // Editors without a switch start in Hangul mode and keep their own state.
  function createController(options) {
    let enabled = true;
    const controller = root.TangliengimImeCore.createTextImeController({
      ...options, enabled: () => enabled,
    });
    bind(options.control, () => {
      enabled = !enabled;
      controller.setEnabled();
      showMode(options.control, enabled);
    });
    return controller;
  }

  // Plain editor fields start with native typing. Compose only the inserted
  // run so existing source (including HTML attributes) stays byte-for-byte intact.
  function bindPlain(control) {
    let enabled = false;
    let run = null;
    const rich = control.isContentEditable;
    const finish = () => { run = null; };
    const switchMode = () => {
      finish();
      enabled = !enabled;
      showMode(control, enabled);
    };
    bind(control, switchMode);
    control.addEventListener('blur', finish);
    control.addEventListener('pointerdown', finish);
    control.addEventListener('compositionstart', finish);
    control.addEventListener('keydown', event => {
      if (!enabled || actions.get(control) !== switchMode || event.key === 'Shift') return;
      if (!eligible(event) || event.keyCode === 229) return finish();
      const selection = rich ? root.getSelection() : null;
      if (rich && (!selection.rangeCount || !control.contains(selection.anchorNode))) return finish();
      const start = rich ? selection.anchorOffset : control.selectionStart;
      const end = rich ? selection.focusOffset : control.selectionEnd;
      if (run && (start !== end || start !== run.end ||
          (rich ? !selection.isCollapsed || run.node !== selection.anchorNode : control.value !== run.value))) finish();
      const undo = event.key === 'Backspace' && run;
      if (!undo && !/^[a-zA-Z1-5]$/.test(event.key)) return finish();
      if (!run) run = {start, composer: new root.TangliengimHangulIme.Composer()};
      if (undo) run.composer.backspace();
      else run.composer.processChar(event.key);
      const text = run.composer.text();
      if (!rich && control.maxLength >= 0 && control.value.length - (end - run.start) + text.length > control.maxLength) {
        event.preventDefault();
        return finish();
      }
      event.preventDefault();
      if (rich) {
        // Use the story editor's native editing commands to keep formatting and undo.
        if (run.node) selection.setBaseAndExtent(run.node, run.start, run.node, run.end);
        document.execCommand(text ? 'insertText' : 'delete', false, text);
        const node = selection.anchorNode;
        const cursor = selection.anchorOffset;
        if (!text || !node || node.nodeType !== 3 ||
            node.data.slice(cursor - text.length, cursor) !== text) return finish();
        run.node = node;
        run.start = cursor - text.length;
        run.end = cursor;
        return;
      }
      control.setRangeText(text, run.start, end, 'end');
      run.end = control.selectionEnd;
      run.value = control.value;
      if (!text) finish();
      control.dispatchEvent(new Event('input', {bubbles: true}));
    });
  }

  // Locally launched editors create inputs on demand, including in dialogs.
  // Dedicated controllers above take precedence over plain text entry.
  if (document.currentScript?.hasAttribute('data-editor')) {
    root.addEventListener('focusin', ({target}) => {
      if (actions.has(target) || target.readOnly || target.disabled ||
          target.closest('[data-no-shift-shortcut]')) return;
      if (target.matches('textarea, [contenteditable="true"]') ||
          (target.tagName === 'INPUT' && ['text', 'search'].includes(target.type))) {
        bindPlain(target);
      }
    });
  }

  root.TliShiftShortcut = {bind, createController, bindPlain};
})(window);
