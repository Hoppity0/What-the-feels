// Written by scripts/build-web.mjs from the environment. The key is the public one.
window.SITE = {"supabaseUrl":"https://YOUR-PROJECT.supabase.co","publishableKey":"sb_publishable_...","company":"[Publisher]","address":"[Address]","email":"hello@wtfeels.com","updated":"22 December 2026"};
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-fill]').forEach((el) => { el.textContent = window.SITE[el.dataset.fill]; });
  document.querySelectorAll('[data-mail]').forEach((el) => { el.textContent = window.SITE.email; el.href = 'mailto:' + window.SITE.email; });
});
