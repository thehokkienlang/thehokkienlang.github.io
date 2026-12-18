// Use the same composer and physical key mapping as the Hokkien IME.
window.learnLesson.typing = function (task, updateNav) {
  const { Composer, KEY_TO_JAMO, readingKeys } = window.TangliengimHangulIme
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
      status.textContent = step < 0 ? 'Delete the extra letters.' :
        ['Start with ', 'The vowel is ', 'The final is '][step] + letters[step] + '.'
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
