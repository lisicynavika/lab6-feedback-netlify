const subjects = ['Учебный вопрос', 'Техническая проблема', 'Другое'];
const groupPattern = /^(?=.{2,30}$)(?=.*[0-9])[А-Яа-яЁёA-Za-z0-9]+(?:[ -][А-Яа-яЁёA-Za-z0-9]+)*$/;
const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});

const contact = {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Используйте POST.' }, 405);
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'Запрос с другого сайта запрещён.' }, 403);
    if (!request.headers.get('content-type')?.includes('application/json')) return json({ error: 'Ожидается JSON.' }, 415);
    let body;
    try { body = await request.json(); }
    catch { return json({ error: 'Некорректный JSON.' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Некорректные данные.' }, 400);
    if (typeof body.website === 'string' && body.website.trim()) return json({ message: 'Спасибо! Сообщение отправлено.' });
    const limits = { name: 60, group: 30, email: 120, phone: 25, subject: 40, message: 1500 };
    const fields = {};
    for (const [key, limit] of Object.entries(limits)) {
      const value = body[key] ?? '';
      if (typeof value !== 'string' || value.length > limit) return json({ error: `Проверьте поле ${key}.` }, 400);
      fields[key] = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    }
    const { name, group, email, phone, subject, message } = fields;
    if (name.length < 2) return json({ error: 'Имя должно содержать минимум 2 символа.' }, 400);
    if (!groupPattern.test(group)) return json({ error: 'Некорректный номер группы.' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'Проверьте электронную почту.' }, 400);
    if (phone && !/^[0-9+() -]{7,25}$/.test(phone)) return json({ error: 'Проверьте телефон.' }, 400);
    if (!subjects.includes(subject)) return json({ error: 'Выберите тему обращения из списка.' }, 400);
    if (message.length < 10) return json({ error: 'Сообщение должно содержать минимум 10 символов.' }, 400);
    if (body.consent !== true) return json({ error: 'Подтвердите согласие на обработку данных.' }, 400);
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) {
      console.error('Telegram environment variables are missing');
      return json({ error: 'Сервис отправки пока не настроен.' }, 500);
    }
    const time = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Europe/Moscow' }).format(new Date());
    const telegramText = [
      '📩 Новое обращение с сайта', '', `Имя: ${name}`, `Группа: ${group}`,
      `Тема: ${subject}`, `Email: ${email}`, `Телефон: ${phone || 'не указан'}`,
      '', 'Сообщение:', message, '', `Время: ${time}`
    ].join('\n');
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: telegramText }),
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        console.error('Telegram rejected message:', result.description);
        return json({ error: 'Telegram не принял сообщение. Проверьте настройки бота.' }, 502);
      }
    } catch {
      console.error('Telegram request failed');
      return json({ error: 'Не удалось связаться с Telegram.' }, 502);
    }
    return json({ message: 'Спасибо! Сообщение отправлено администратору.' });
  }
};

export default async function handler(request) { return contact.fetch(request); }
export const config = { path: '/api/contact' };
