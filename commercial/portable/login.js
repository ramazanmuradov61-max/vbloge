const form = document.querySelector('form'),
  password = form.elements.password,
  email = form.elements.email
const msg = document.querySelector('#message')
const params = new URLSearchParams(location.search)
const code = location.hash.slice(1)
if (code) history.replaceState(null, '', '/account')
let mode = code ? 'confirm' : params.has('logout') ? 'logout' : 'login'
if (params.get('back')?.match(/^u\/[\w.-]+$/)) localStorage.setItem('public-profile', params.get('back'))
function show() {
  document.querySelector('h1').textContent = {
    confirm: 'Задайте пароль',
    login: 'Вход',
    reset: 'Восстановление доступа',
    signup: 'Регистрация',
    logout: 'Выход',
  }[mode]
  email.disabled = email.parentElement.hidden = ['confirm', 'logout'].includes(mode)
  password.disabled = password.parentElement.hidden = !['confirm', 'login'].includes(mode)
  password.autocomplete = mode === 'confirm' ? 'new-password' : 'current-password'
  form.querySelector('button').textContent =
    { confirm: 'Сохранить пароль', login: 'Войти', logout: 'Выйти' }[mode] || 'Отправить ссылку'
  for (const el of document.querySelectorAll('[data-mode]'))
    el.hidden = mode === el.dataset.mode || ['logout', 'confirm'].includes(mode)
  msg.textContent = ''
}
show()
document.querySelectorAll('[data-mode]').forEach(
  (el) =>
    (el.onclick = () => {
      mode = el.dataset.mode
      show()
    }),
)
form.onsubmit = async (e) => {
  e.preventDefault()
  const button = form.querySelector('button')
  button.disabled = true
  try {
    const r = await fetch('/account', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: mode,
        email: email.value,
        password: password.disabled ? undefined : password.value,
        token: code,
      }),
    })
    const v = await r.json()
    if (!r.ok) {
      msg.textContent = v.error
      return
    }
    if (v.done) {
      const back = localStorage.getItem('public-profile')
      localStorage.removeItem('public-profile')
      location.replace('/#' + (mode !== 'logout' && /^u\/[\w.-]+$/.test(back) ? back : 'home'))
    } else
      msg.textContent = 'Если адрес подходит, письмо со ссылкой придёт на почту. Ссылка действует 30 минут.'
  } catch {
    msg.textContent = 'Проверьте соединение'
  } finally {
    button.disabled = false
  }
}
