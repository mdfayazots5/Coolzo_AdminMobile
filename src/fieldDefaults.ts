// Safety net for fields written without them: a length limit and an accessible name.
// A limit or label set on the field itself always wins.
const LIMITS: Record<string, number> = { text: 128, search: 128, email: 128, tel: 16, password: 128, textarea: 512 };

function apply() {
  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select').forEach((field) => {
    if (!(field instanceof HTMLSelectElement)) {
      const limit = LIMITS[field instanceof HTMLTextAreaElement ? 'textarea' : field.type];
      // web addresses can be long, so they keep no limit
      if (limit && !field.hasAttribute('maxlength') && !/url|link|image|https?:/i.test(`${field.name} ${field.placeholder}`)) {
        // the server takes longer addresses than other one-line values
        field.maxLength = /address/i.test(`${field.name} ${field.placeholder} ${field.getAttribute('aria-label')}`) && limit === 128 && field.type !== 'email' ? 256 : limit;
      }
    }

    if (field.getAttribute('aria-label') || field.labels?.length) return;
    const name = ('placeholder' in field && field.placeholder)
      || field.closest('div')?.querySelector('label, span')?.textContent?.trim()
      || (field instanceof HTMLSelectElement ? field.options[0]?.text : field.name || field.type);
    if (name) field.setAttribute('aria-label', name);
  });
}

export function applyFieldDefaults() {
  apply();
  new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
}
