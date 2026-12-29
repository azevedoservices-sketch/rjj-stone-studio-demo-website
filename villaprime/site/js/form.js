// Runs a form's handler when it is sent: by its button or by Enter in a field.
// It does not wait for the browser's own "submit", which some frames that show the page never allow.

/**
 * @param {HTMLFormElement} form
 * @param {() => void} send what to do when the form is sent
 */
export function onSend(form, send) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    send();
  });
  form.addEventListener("click", (event) => {
    const button = event.target.closest('button[type="submit"]');
    if (!button || !form.contains(button)) return;
    event.preventDefault(); // so the browser's own "submit" does not send it a second time
    send();
  });
  form.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || event.defaultPrevented) return;
    if (!event.target.matches('input:not([type="checkbox"]):not([type="radio"])')) return;
    event.preventDefault();
    send();
  });
}
