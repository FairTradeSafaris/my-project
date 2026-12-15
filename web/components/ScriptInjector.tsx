"use client";

import { useEffect, useMemo, useRef } from "react";

export type Script = {
  label?: string;
  code: string;
  once?: boolean;
};

export type ScriptLike = Script | string;

type Props = {
  scripts?: ScriptLike[];
  cspNonce?: string;
  target?: "head" | "body";
};

const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return String(h);
};

const toScriptObject = (s: ScriptLike): Script =>
  typeof s === "string" ? { code: s, once: true } : s;

export default function ScriptInjector({
  scripts = [],
  cspNonce,
  target = "body",
}: Props) {
  const normalized = useMemo(
    () =>
      scripts.map(toScriptObject).map((s) => ({
        ...s,
        code: s.code?.trim() ?? "",
        once: s.once ?? true,
      })),
    [scripts]
  );

  const createdEls = useRef<{
    scripts: HTMLScriptElement[];
    links: HTMLLinkElement[];
    styles: HTMLStyleElement[];
  }>({ scripts: [], links: [], styles: [] });

  useEffect(() => {
    const addedScripts: HTMLScriptElement[] = [];
    const addedLinks: HTMLLinkElement[] = [];
    const addedStyles: HTMLStyleElement[] = [];
    const container = target === "head" ? document.head : document.body;

    normalized.forEach(({ code, label, once }) => {
      if (!code) return;

      const template = document.createElement("template");
      template.innerHTML = code;

      // batch 36: a snippet with an ES module (the n8n chat widget) starts a
      // widget that stays on the page, so its elements must not be removed
      // (and the module must not run twice) when this component re-mounts
      const keep = !!template.content.querySelector('script[type="module"]');

      const scriptTags = template.content.querySelectorAll("script");
      scriptTags.forEach((node) => {
        const src = node.getAttribute("src") || "";
        const signature = src
          ? `src:${src}`
          : `inline:${hash(node.textContent ?? "")}`;

        if (once) {
          const exists =
            !!document.querySelector(
              `script[data-signature="${CSS.escape(signature)}"]`
            ) ||
            (!!src &&
              !!document.querySelector(`script[src="${CSS.escape(src)}"]`));
          if (exists) return;
        }

        const script = document.createElement("script");
        const isModule =
          (node.getAttribute("type") || "").toLowerCase() === "module";

        for (const attr of Array.from(node.attributes)) {
          script.setAttribute(attr.name, attr.value);
        }

        if (!script.getAttribute("nonce") && cspNonce) {
          script.setAttribute("nonce", cspNonce);
        }

        script.setAttribute("data-injected-by", "ScriptInjector");
        if (label) script.setAttribute("data-label", label);
        script.setAttribute("data-signature", signature);

        // ✅ Inline script handling with safe DOM-ready check
        if (!src && node.textContent && isModule) {
          // batch 36: module code can't be wrapped in a function (its import
          // lines would fail) and a module already waits for the page
          script.textContent = node.textContent;
        } else if (!src && node.textContent) {
          const js = node.textContent;
          script.textContent = `
            try {
              if (document.readyState === 'complete' || document.readyState === 'interactive') {
                (function() {
                  ${js}
                })();
              } else {
                document.addEventListener('DOMContentLoaded', function() {
                  (function() {
                    ${js}
                  })();
                });
              }
            } catch(e) {
              console.error('[ScriptInjector] Inline script error:', e);
            }
          `;
        }

        container.appendChild(script);
        if (!keep) addedScripts.push(script);
      });

      const linkTags = template.content.querySelectorAll("link");
      linkTags.forEach((node) => {
        const href = node.getAttribute("href");
        const rel = node.getAttribute("rel");

        if (!href || !rel) return;

        const signature = `rel:${rel}-href:${href}`;

        if (once) {
          const exists = !!document.querySelector(
            `link[rel="${rel}"][href="${href}"]`
          );
          if (exists) return;
        }

        const link = document.createElement("link");
        for (const attr of Array.from(node.attributes)) {
          link.setAttribute(attr.name, attr.value);
        }

        link.setAttribute("data-injected-by", "ScriptInjector");
        if (label) link.setAttribute("data-label", label);
        link.setAttribute("data-signature", signature);

        document.head.appendChild(link);
        if (!keep) addedLinks.push(link);
      });

      // batch 36: <style> blocks inside a snippet (they were ignored before)
      const styleTags = template.content.querySelectorAll("style");
      styleTags.forEach((node) => {
        const css = node.textContent ?? "";
        if (!css.trim()) return;
        const signature = `style:${hash(css)}`;

        if (once) {
          const exists = !!document.querySelector(
            `style[data-signature="${CSS.escape(signature)}"]`
          );
          if (exists) return;
        }

        const style = document.createElement("style");
        for (const attr of Array.from(node.attributes)) {
          style.setAttribute(attr.name, attr.value);
        }
        style.setAttribute("data-injected-by", "ScriptInjector");
        if (label) style.setAttribute("data-label", label);
        style.setAttribute("data-signature", signature);
        style.textContent = css;

        document.head.appendChild(style);
        if (!keep) addedStyles.push(style);
      });
    });

    createdEls.current.scripts = addedScripts;
    createdEls.current.links = addedLinks;
    createdEls.current.styles = addedStyles;

    return () => {
      createdEls.current.scripts.forEach((el) =>
        el.parentNode?.removeChild(el)
      );
      createdEls.current.links.forEach((el) => el.parentNode?.removeChild(el));
      createdEls.current.styles.forEach((el) => el.parentNode?.removeChild(el));
    };
  }, [normalized, cspNonce, target]);

  return null;
}
