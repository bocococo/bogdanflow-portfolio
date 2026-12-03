/* The contact form: name, email or phone, and a short message. Fields are checked on send, the message goes out in
   the background (send.ts), the sending state shows on the button, and a sent message ends with a few water drops. */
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
      await send(`New message from ${d.name}`, { Name: d.name, 'Email or phone': d.contact, Message: d.message }, d.contact);
      f.reset(); f.classList.add('done'); state.textContent = 'Thank you. I’ll get back to you within a day.'; dropsAt(btn);
    } catch {
      state.textContent = 'That didn’t go through. Please try again in a moment, or write to me directly.';
    } finally {
      btn.disabled = false; f.classList.remove('busy'); label.textContent = 'Send message';
    }
  });
}
