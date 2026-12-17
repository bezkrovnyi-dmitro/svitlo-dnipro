/* Налаштування сайту.
   addrApi — адреса проксі для пошуку за адресою (Cloudflare Worker, див. worker/address-proxy.js).
   Локально (node scripts/serve.mjs) проксі вбудований: /api.
   Порожній рядок — пошук за адресою вимкнено, лишається вибір черги вручну. */
window.CONFIG = {
  addrApi: /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '/api' : '',
  city: { name: 'Дніпро', lat: 48.4647, lon: 35.0462 },
  site: '', // повна адреса сайту для «Поділитися»; порожньо — береться поточна
  chat: '',   // посилання на чат сусідів (Telegram) — додасте пізніше
  donate: '', // посилання на банку monobank — додасте пізніше
};
