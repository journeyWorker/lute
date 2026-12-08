/**
 * The theme select swaps `data-theme` and every colour on the page changes in
 * one frame. Wrap that change in a same-document view transition so the page
 * dissolves between the two themes (durations: `styles/motion.css`).
 *
 * Starlight's own `change` handler stays the one that applies the theme: this
 * only holds the event back, then re-dispatches it inside the transition.
 */
let replaying = false;

document.addEventListener(
  "change",
  (event) => {
    const select = event.target;
    if (
      replaying ||
      !(select instanceof HTMLSelectElement) ||
      select.closest("starlight-theme-select") === null
    )
      return;
    if (typeof document.startViewTransition !== "function") return;
    event.stopImmediatePropagation();
    const root = document.documentElement;
    root.setAttribute("data-motion-theme", "");
    const transition = document.startViewTransition(() => {
      replaying = true;
      try {
        select.dispatchEvent(new Event("change", { bubbles: true }));
      } finally {
        replaying = false;
      }
    });
    void transition.finished.finally(() => root.removeAttribute("data-motion-theme"));
  },
  true,
);
