const form = document.querySelector('#contact-form');
const button = document.querySelector('#submit-button');
const status = document.querySelector('#status');
const message = document.querySelector('#message');
const counter = document.querySelector('#counter');
let sending = false;
let blockedUntil = 0;
const groupPattern = /^(?=.{2,30}$)(?=.*[0-9])[А-Яа-яЁёA-Za-z0-9]+(?:[ -][А-Яа-яЁёA-Za-z0-9]+)*$/;

function updateButton() {
  const seconds = Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));
  button.disabled = sending || seconds > 0;
  if (sending) button.textContent = 'Отправка…';
  else if (seconds > 0) button.textContent = `Повторная отправка через ${seconds} с`;
  else button.textContent = 'Отправить сообщение';
}
setInterval(updateButton, 250);
message.addEventListener('input', () => { counter.textContent = `${message.value.length} / 1500`; });
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending || Date.now() < blockedUntil) return;
  const group = form.elements.group;
  group.setCustomValidity(groupPattern.test(group.value.trim()) ? '' : 'Укажите группу по формату, описанному под полем.');
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const payload = Object.fromEntries(data);
  payload.consent = data.get('consent') === 'on';
  sending = true;
  updateButton();
  status.textContent = '';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Ошибка отправки.');
    status.className = 'success';
    status.textContent = result.message;
    form.reset();
    counter.textContent = '0 / 1500';
    blockedUntil = Date.now() + 30000;
  } catch (error) {
    status.className = 'error';
    status.textContent = error.message || 'Не удалось отправить сообщение.';
  } finally {
    sending = false;
    updateButton();
  }
});
