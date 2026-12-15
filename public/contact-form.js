document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  if (target.closest("[data-contact-open]")) {
    const dialog = document.querySelector("[data-contact-dialog]");
    dialog?.showModal();
    dialog?.querySelector("input")?.focus();
    return;
  }

  const dialog = target.closest("[data-contact-dialog]");
  if (!dialog) return;
  if (target.closest("[data-contact-close]")) dialog.close();
  if (target === dialog) {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.matches("[data-contact-form]")) return;
  event.preventDefault();

  const submitButton = form.querySelector("button[type=submit]");
  if (submitButton.disabled) return;

  const dialog = form.closest("dialog");
  const errorNotice = dialog.querySelector("[data-contact-error]");
  const successNotice = dialog.querySelector("[data-contact-success]");
  const sendError = "Не удалось отправить сообщение. Попробуйте ещё раз.";
  errorNotice.hidden = true;
  submitButton.disabled = true;
  submitButton.textContent = "Отправляем…";

  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      errorNotice.textContent = result.error || sendError;
      errorNotice.hidden = false;
      return;
    }

    form.reset();
    if (dialog.open) {
      form.hidden = true;
      successNotice.hidden = false;
      successNotice.focus();
      dialog.addEventListener("close", () => {
        form.hidden = false;
        successNotice.hidden = true;
      }, { once: true });
    }
  } catch {
    errorNotice.textContent = sendError;
    errorNotice.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Отправить";
  }
});
