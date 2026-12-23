import { currentTheme, fonts } from './theme';

/** A plain dialog element, since React Native's Alert does nothing on the web. */
function show(title: string, message: string, action: string, cancel: boolean): Promise<boolean> {
  const t = currentTheme();
  return new Promise((done) => {
    const box = document.createElement('dialog');
    box.style.cssText = `border:1px solid ${t.line};box-shadow:0 0 0 100vmax rgba(0,0,0,.4);border-radius:24px;padding:24px;max-width:min(360px,calc(100vw - 44px));box-sizing:border-box;background:${t.card};color:${t.ink};font:16.5px/1.45 ${fonts.text},system-ui,sans-serif`;
    const add = (tag: string, text: string, css: string, parent: HTMLElement = box) => {
      const el = document.createElement(tag);
      el.textContent = text;
      el.style.cssText = css;
      parent.appendChild(el);
      return el;
    };
    add('div', title, `font:21px/1.3 ${fonts.strong},system-ui,sans-serif;letter-spacing:-.35px;margin-bottom:8px`);
    box.setAttribute('aria-label', title);
    add('div', message, '');
    const row = add('div', '', 'display:flex;gap:10px;margin-top:18px;justify-content:flex-end');
    const button = `font:16px/1.4 ${fonts.strong},system-ui,sans-serif;border:0;border-radius:24px;padding:12px 20px;cursor:pointer;`;
    const end = (v: boolean) => { box.close(); box.remove(); done(v); };
    if (cancel) add('button', 'Cancel', button + 'background:transparent;color:inherit', row).onclick = () => end(false);
    add('button', action, button + `background:${t.button};color:${t.onButton}`, row).onclick = () => end(true);
    box.oncancel = () => end(false);
    document.body.appendChild(box);
    box.showModal();
  });
}

export const confirm = (title: string, message: string, action: string, _destructive = true) => show(title, message, action, true);
export const tell = (title: string, message: string) => void show(title, message, 'OK', false);
