/** Wires a form to POST JSON to its `data-endpoint` and report the result in `.form-status`. */
export function submitJson(
  form: HTMLFormElement,
  options: { body: (data: FormData) => Record<string, unknown>; success: string },
): void {
  const status = form.querySelector<HTMLElement>('.form-status');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const show = (text: string, tone: 'ok' | 'error') => {
    if (!status) return;
    status.textContent = text;
    status.dataset.tone = tone;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const endpoint = form.dataset.endpoint;
    if (!endpoint) return;
    if (button) button.disabled = true;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options.body(new FormData(form))),
      });
      if (res.ok) {
        form.reset();
        show(options.success, 'ok');
      } else if (res.status === 429) {
        show('Too many tries. Please wait a few minutes.', 'error');
      } else if (res.status === 400) {
        show('Please check the email address.', 'error');
      } else {
        show('Something went wrong. Please email us instead.', 'error');
      }
    } catch {
      show('Couldn’t reach Doseberry. Check your connection and try again.', 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });
}
