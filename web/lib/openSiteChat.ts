// Batch 36: opens the website chat, whichever one is on the page.
//   1. n8n chat widget (Jeffy Thomas): click its round button (.chat-window-toggle),
//      but only when the chat window is not already open
//   2. Zoho SalesIQ (old chat): show its window, if it is still on the page
// Returns true once the chat was opened (or was already open).
type Zoho = { salesiq?: { floatwindow?: { visible?: (v: string) => void } } };

export function openSiteChatNow(): boolean {
  if (typeof document === "undefined") return false;
  const toggle = document.querySelector<HTMLElement>(".chat-window-toggle");
  if (toggle) {
    const win = document.querySelector<HTMLElement>(".chat-window");
    const isOpen = !!win && window.getComputedStyle(win).display !== "none";
    if (!isOpen) toggle.click();
    return true;
  }
  const z = (window as unknown as { $zoho?: Zoho }).$zoho;
  const show = z?.salesiq?.floatwindow?.visible;
  if (typeof show === "function") {
    show("show");
    return true;
  }
  return false;
}

// The chat script may still be loading, so try again every 250 ms for up to
// 15 seconds. Returns a function that stops trying.
export function openSiteChatWhenReady(): () => void {
  if (openSiteChatNow()) return () => {};
  let tries = 0;
  const t = window.setInterval(() => {
    if (openSiteChatNow() || ++tries > 60) window.clearInterval(t);
  }, 250);
  return () => window.clearInterval(t);
}
