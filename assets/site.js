// Gilt auf allen Seiten: Menü schließen, Anfrageformular
document.addEventListener('click', e => {
  const menu = document.querySelector('.menu');
  if (menu?.open && (e.target.closest('.menu a') || !e.target.closest('.menu'))) menu.open = false;
});

// ?leistung=Textil in der Adresse wählt die passende Leistung vor
export function prefill(query = location.search) {
  const want = new URLSearchParams(query).get('leistung'), select = document.querySelector('main:not([hidden]) select[name=leistung]');
  if (want && select) for (const o of select.options) if (o.value === want) select.value = want;
}
prefill();

const LIMIT = 10 * 1024 * 1024;
document.addEventListener('submit', async e => {
  const form = e.target.closest('form.anfrage'); if (!form) return;
  e.preventDefault();
  const note = form.querySelector('[role=status]'), button = form.querySelector('button');
  const say = (text, bad = false) => { note.textContent = text; note.classList.toggle('bad', bad); };
  if (document.documentElement.dataset.flat) return say('Im Entwurf wird noch nichts verschickt.');
  // Ohne eigenen Server (GitHub): Anfrage als fertige E-Mail im Mailprogramm öffnen
  const an = document.documentElement.dataset.mail;
  if (an) {
    const f = n => form.elements[n].value.trim();
    if (f('website')) return;
    const text = `${f('nachricht')}\n\nLeistung: ${f('leistung')}\nName: ${f('name')}\nE-Mail: ${f('email')}\nTelefon: ${f('telefon') || 'nicht angegeben'}\n`;
    location.href = `mailto:${an}?subject=${encodeURIComponent('Anfrage ' + f('leistung') + ': ' + f('name'))}&body=${encodeURIComponent(text.replace(/\r?\n/g, '\r\n'))}`;
    return say(`Ihre Anfrage steht jetzt in Ihrem Mailprogramm. Bitte dort noch auf Senden tippen. Es hat sich nichts geöffnet? Schreiben Sie an ${an} oder rufen Sie an: 02421 28900.`);
  }
  const size = [...form.elements['dateien[]'].files].reduce((n, f) => n + f.size, 0);
  if (size > LIMIT) return say('Die Dateien sind zusammen größer als 10 MB. Bitte schicken Sie große Dateien über die ReproCloud oder bringen Sie sie auf einem USB-Stick mit.', true);
  button.disabled = true; say('Wird gesendet …');
  try {
    const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    const answer = await r.json();
    if (!answer.ok) throw new Error(answer.text);
    form.reset(); say(answer.text);
  } catch (err) {
    say(err instanceof TypeError || err instanceof SyntaxError || !err.message ? 'Das Senden hat nicht geklappt. Bitte rufen Sie uns an: 02421 28900.' : err.message, true);
  } finally { button.disabled = false; }
});
