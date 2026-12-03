/* Sending the contact form and the drawings.
   With PUBLIC_FORM_ENDPOINT set at build time, both are posted there as multipart form data (fields, plus the drawing
   as a PNG file named "attachment"), which suits a form service or a small worker that emails them on.
   Until an endpoint is set, the visitor's own mail app opens with everything filled in, and a drawing downloads so it
   can be attached. */
import { site } from '../data/site';

const ENDPOINT = import.meta.env.PUBLIC_FORM_ENDPOINT as string | undefined;

export type Sent = 'sent' | 'mail';

export async function send(subject: string, fields: Record<string, string>, file?: Blob): Promise<Sent> {
  if (ENDPOINT) {
    const fd = new FormData();
    fd.append('_subject', subject);
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    if (file) fd.append('attachment', file, 'drawing.png');
    const r = await fetch(ENDPOINT, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`send failed: ${r.status}`);
    return 'sent';
  }
  if (file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = 'drawing.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const body = Object.entries(fields).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)}: ${v}`).join('\n') + (file ? '\n\n(The drawing is attached: drawing.png)' : '');
  location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return 'mail';
}

/** An email address or a phone number (seven or more digits, spaces and + ( ) - . allowed). */
export const validContact = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || (/^\+?[\d\s().-]+$/.test(v) && v.replace(/\D/g, '').length >= 7);

/** A little celebration: water drops around an element (field.ts listens). */
export function dropsAt(el: Element, n = 7) {
  const r = el.getBoundingClientRect();
  dispatchEvent(new CustomEvent('px:drops', { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2, n } }));
}
