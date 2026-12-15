"use client";
// Website chat (n8n chat widget, or Zoho SalesIQ until it is swapped out). Loads straight away after Accept (as before). For
// everyone else a small "Chat with us" button loads it on click, so people
// who decline cookies can still reach the team.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import ScriptInjector, { type ScriptLike } from "@/components/ScriptInjector";
import { openSiteChatWhenReady } from "@/lib/openSiteChat";

export default function ChatLauncher({ scripts, autoLoad }: { scripts: ScriptLike[]; autoLoad: boolean }) {
  const [requested, setRequested] = useState(false);
  // batch 17: counts "open the chat" requests (this button or a ChatButton)
  const [openCount, setOpenCount] = useState(0);
  const pathname = usePathname() || "";
  const load = autoLoad || requested;

  // batch 17: "Chat with us" buttons elsewhere on the page (components/ChatButton.tsx)
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ handled?: boolean }>).detail;
      if (detail) detail.handled = true;
      setRequested(true);
      setOpenCount((n) => n + 1);
    };
    window.addEventListener("fts:open-chat", onOpen);
    return () => window.removeEventListener("fts:open-chat", onOpen);
  }, []);

  // after a click, open the chat window once the chat is ready
  // (batch 36: n8n widget button, falling back to Zoho SalesIQ)
  useEffect(() => {
    if (!openCount) return;
    return openSiteChatWhenReady();
  }, [openCount]);

  const hideHere = /^\/(sign-in|sign-up|sso-callback)/.test(pathname);

  // batch 36: the n8n widget stays on the page once loaded, so hide it on the
  // sign-in pages (same pages where the chat is not offered)
  useEffect(() => {
    const el = document.getElementById("n8n-chat");
    if (el) el.style.display = hideHere ? "none" : "";
  }, [hideHere]);

  if (hideHere) return null;
  if (load) return <ScriptInjector scripts={scripts} />;

  return (
    <button
      type="button"
      onClick={() => {
        setRequested(true);
        setOpenCount((n) => n + 1);
      }}
      className="fixed bottom-[84px] right-4 z-[60] inline-flex items-center gap-2 rounded-full bg-[#5d4037] px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#4a3328] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b48a] md:bottom-6 md:right-6"
      aria-label="Chat with us"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
      Chat with us
    </button>
  );
}
