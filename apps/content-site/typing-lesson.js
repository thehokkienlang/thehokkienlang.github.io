// Use the same composer and physical key mapping as the Hokkien IME.
window.learnLesson.typing = function (task, updateNav) {
  const { Composer, KEY_TO_JAMO, readingKeys } = window.TangliengimHangulIme
  const hints = {
    'zh-Hant': ['先輸入 ', '母音是 ', '結尾子音是 ', '請刪除多餘的字母。', '。'],
    'zh-Hans': ['先输入 ', '元音是 ', '结尾辅音是 ', '请删除多余的字母。', '。']
  }[document.documentElement.lang] || ['Start with ', 'The vowel is ', 'The final is ', 'Delete the extra letters.', '.']
  const target = task.querySelector('.solution strong').textContent
  const letters = task.querySelector('.solution span').textContent.split(' + ')
  const pad = task.querySelector('.practice-pad')
  const output = task.querySelector('output')
  const status = task.querySelector('.verdict')
  const composer = new Composer()
  const keys = [...'rwQakldg'] // initials, vowels and finals used in the three blocks
  const check = task.querySelector('.check')
  check.textContent = window.learnLesson.checkLabel
  function refresh() {
    output.value = composer.text()
    status.textContent = ''
    task.removeAttribute('data-checked')
    updateNav()
  }
  function type(key) {
    if (key === 'Backspace') composer.backspace()
    else composer.processChar(key)
    refresh()
  }
  for (const key of keys) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = KEY_TO_JAMO[key]
    const shortcut = document.createElement('small')
    shortcut.textContent = key === 'Q' ? 'Shift + Q' : key.toUpperCase()
    button.append(shortcut)
    button.onclick = () => type(key)
    task.querySelector('.practice-keys').append(button)
  }
  task.querySelector('.erase').onclick = () => type('Backspace')
  check.onclick = () => {
    const answer = composer.text()
    status.classList.toggle('retry', answer !== target)
    if (answer === target) {
      task.setAttribute('data-checked', '')
      status.textContent = window.learnLesson.correct + ' ' + letters.join(' + ') + ' → ' + target
    } else {
      const expected = readingKeys(target)
      const typed = readingKeys(answer) || ''
      const step = [...expected].findIndex((key, i) => key !== typed[i])
      status.textContent = step < 0 ? hints[3] : hints[step] + letters[step] + hints[4]
    }
    updateNav()
  }
  task.addEventListener('quiz-reset', () => {
    composer.setText('')
    refresh()
  })
  document.addEventListener('keydown', event => {
    if (task.hidden || !task.closest('.active') || event.defaultPrevented || event.ctrlKey ||
        event.metaKey || event.altKey || event.isComposing || document.querySelector('#book-menu[open]') ||
        event.target.closest('input,textarea,select,[contenteditable],header,footer')) return
    if (keys.includes(event.key) || event.key === 'Backspace') {
      event.preventDefault()
      type(event.key)
    }
  })
  task.querySelector('details').hidden = true
  pad.hidden = false
}
