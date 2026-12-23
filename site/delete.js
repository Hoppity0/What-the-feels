const $ = (id) => document.getElementById(id);
const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
const post = async (path, body, token) => {
  const headers = { apikey: SITE.publishableKey, 'content-type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(SITE.supabaseUrl + path, { method: 'POST', headers, body: JSON.stringify(body) });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
};
const during = async (form, work) => {
  const button = form.querySelector('button');
  button.disabled = true;
  try { await work(); } catch { say("Couldn't reach the server. Check your connection and try again.", true); }
  button.disabled = false;
};

$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  during($('ask'), async () => {
    const r = await post('/auth/v1/otp', { email: $('email').value.trim().toLowerCase(), create_user: false });
    if (r.status === 429) return say('Too many codes requested. Wait a minute, then try again.', true);
    if (r.status >= 500) return say("The code couldn't be sent. Try again in a few minutes.", true);
    // The same answer either way, so this page can't be used to find out who has an account.
    $('ask').hidden = true; $('confirm').hidden = false; $('code').focus();
    say('If there is an account for that email, a code is on its way.');
  });
});

$('confirm').addEventListener('submit', (e) => {
  e.preventDefault();
  during($('confirm'), async () => {
    const v = await post('/auth/v1/verify', { email: $('email').value.trim().toLowerCase(), token: $('code').value, type: 'email' });
    if (!v.ok || !v.data.access_token) return say("That code didn't work. Check it, or reload the page to get a new one.", true);
    const d = await post('/functions/v1/delete-account', {}, v.data.access_token);
    if (!d.ok) return say('Your account was not deleted. Reload the page and try again, or write to us.', true);
    $('confirm').hidden = true;
    say('Your account and backup have been deleted.');
  });
});
