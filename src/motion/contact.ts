/* The contact form: name, email or phone, and a short message. Fields are checked on send, the sending state shows
   on the button, and a sent message ends with a few water drops around it. */
import { send, validContact, dropsAt } from './send';

export function initContact() {
  const f = document.querySelector<HTMLFormElement>('[data-form="contact"]');
  if (!f) return;
  const btn = f.querySelector<HTMLButtonElement>('button[type="submit"]')!, state = f.querySelector<HTMLElement>('.fstate')!;
  const label = btn.querySelector('.lbl') || btn;
  const bad = (name: string, on: boolean) => f.querySelector(`[name="${name}"]`)!.closest('.fld')!.classList.toggle('bad', on);
  f.addEventListener('input', (e) => { (e.target as Element).closest('.fld')?.classList.remove('bad'); if (!f.querySelector('.fld.bad')) state.textContent = ''; });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v).trim()]));
    const nameOk = !!d.name, contactOk = validContact(d.contact || ''), msgOk = !!d.message;
    bad('name', !nameOk); bad('contact', !contactOk); bad('message', !msgOk);
    if (!nameOk || !contactOk || !msgOk) {
      state.textContent = !contactOk && nameOk && msgOk ? 'Add an email address or a phone number I can reply to.' : 'Fill in the marked fields.';
      return;
    }
    btn.disabled = true; f.classList.add('busy'); label.textContent = 'Sending…'; state.textContent = '';
    try {
      const r = await send(`New message from ${d.name}`, { name: d.name, contact: d.contact, message: d.message });
      if (r === 'sent') { f.reset(); f.classList.add('done'); state.textContent = 'Thank you. I’ll get back to you within a day.'; dropsAt(btn); }
      else state.textContent = 'Your mail app has opened with the message. Just press send there.';
    } catch {
      state.textContent = 'That didn’t go through. Please try again, or write to me directly.';
    } finally {
      btn.disabled = false; f.classList.remove('busy'); label.textContent = 'Send message';
    }
  });
}
