'use strict';

// Just enough of a DOM for TextImeController to run in Node: a text control, a candidate
// container, and the nodes it draws candidates with. Nothing is ever shown; the adapter reads
// the menu from the controller. It is deliberately small, so that a DOM call added to the
// shared IME fails tests/check_windows_ime.cjs rather than failing for a user.

function createNode() {
  const classes = new Set();
  const node = {
    value: '',
    textContent: '',
    selectionStart: 0,
    selectionEnd: 0,
    children: [],
    dataset: {},
    set className(value) {
      classes.clear();
      for (const name of String(value).split(' ')) if (name) classes.add(name);
    },
    get className() { return [...classes].join(' '); },
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle(name, on = !classes.has(name)) { if (on) classes.add(name); else classes.delete(name); },
    },
    setAttribute() {},
    // No events ever arrive: the adapter calls the controller.
    addEventListener() {},
    focus() {},
    contains: () => false,
    setSelectionRange(start, end) { node.selectionStart = start; node.selectionEnd = end; },
    append(...items) { node.children.push(...items); },
    replaceChildren(...items) { node.children = items; },
  };
  return node;
}

function createDocument() {
  return {
    addEventListener() {},
    createElement: () => createNode(),
    createDocumentFragment: () => createNode(),
    createTextNode: text => ({ textContent: text }),
  };
}

module.exports = { createDocument, createNode };
