/* Sending the contact form and the drawings straight to the inbox, in the background: the page posts the fields to
   FormSubmit (formsubmit.co), which emails them on to the site's address. No account is needed; the very first
   message makes FormSubmit send an "Activate form" email to that address, and once it is confirmed every message is
   delivered. PUBLIC_FORM_ENDPOINT at build time can point the forms somewhere else that takes the same JSON. */
import { site } from '../data/site';

const ENDPOINT = (import.meta.env.PUBLIC_FORM_ENDPOINT as string | undefined) || `https://formsubmit.co/ajax/${site.email}`;

/** Sends the fields; resolves when the service has taken them, throws otherwise. */
export async function send(subject: string, fields: Record<string, string>, replyTo?: string): Promise<void> {
  const body: Record<string, string> = { _subject: subject, _template: 'table', _captcha: 'false', ...fields };
  if (replyTo && replyTo.includes('@')) body._replyto = replyTo;
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as { success?: string | boolean; message?: string };
  if (!r.ok || String(j.success) === 'false') throw new Error(j.message || `send failed: ${r.status}`);
}

/** What to tell the visitor when sending failed: until the owner has confirmed the service's activation email, say
    so and point to the address instead. */
export const failText = (e: unknown) => /activ/i.test(String((e as Error)?.message))
  ? `The form is just being switched on. Until then, please write to me at ${site.email}.`
  : 'That didn’t go through. Please try again in a moment, or write to me directly.';

/** An email address or a phone number (seven or more digits, spaces and + ( ) - . allowed). */
export const validContact = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || (/^\+?[\d\s().-]+$/.test(v) && v.replace(/\D/g, '').length >= 7);

/** A little celebration: water drops around an element (field.ts listens). */
export function dropsAt(el: Element, n = 7) {
  const r = el.getBoundingClientRect();
  dispatchEvent(new CustomEvent('px:drops', { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2, n } }));
}
