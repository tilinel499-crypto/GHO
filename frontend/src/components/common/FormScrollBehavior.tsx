import { useEffect } from "react";
import { useLocation } from "react-router-dom";

function isVisibleForm(form: HTMLFormElement) {
  return form.isConnected
    && form.getClientRects().length > 0
    && !form.closest("[hidden], [aria-hidden='true']");
}

function scrollToForm(form: HTMLFormElement) {
  if (!isVisibleForm(form)) return;
  const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
  let ancestor: HTMLElement | null = form;
  while (ancestor && ancestor !== document.body) {
    if (window.getComputedStyle(ancestor).position === "fixed") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    ancestor = ancestor.parentElement;
  }
  form.scrollIntoView({ behavior, block: "start" });
}

function formsIn(node: Node): HTMLFormElement[] {
  if (!(node instanceof Element)) return [];
  const forms = Array.from(node.querySelectorAll("form"));
  if (node instanceof HTMLFormElement) forms.unshift(node);
  return forms;
}

function visibleForms() {
  return Array.from(document.querySelectorAll("form")).filter(isVisibleForm);
}

function FormScrollBehavior() {
  const { pathname, search } = useLocation();
  const opensForm = new URLSearchParams(search).get("new") === "1";

  useEffect(() => {
    const main = document.querySelector("main");
    const firstForm = Array.from(main?.querySelectorAll("form") ?? []).find(isVisibleForm);
    if (firstForm) {
      scrollToForm(firstForm);
    } else {
      const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth";
      window.scrollTo({ top: 0, behavior });
    }
  }, [pathname, opensForm]);

  useEffect(() => {
    let frame = 0;
    const schedule = (callback: () => void) => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(callback);
    };
    const scrollToNewlyVisibleForm = () => {
      const beforeClick = new Set(visibleForms());
      schedule(() => {
        const openedForm = visibleForms().find((form) => !beforeClick.has(form));
        if (openedForm) scrollToForm(openedForm);
      });
    };
    const observer = new MutationObserver((mutations) => {
      const candidates = new Set<HTMLFormElement>();
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => formsIn(node).forEach((form) => candidates.add(form)));
        }
      }

      const openedForm = Array.from(candidates).find(isVisibleForm);
      if (!openedForm) return;
      schedule(() => scrollToForm(openedForm));
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
    document.addEventListener("click", scrollToNewlyVisibleForm, true);

    return () => {
      observer.disconnect();
      document.removeEventListener("click", scrollToNewlyVisibleForm, true);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}

export default FormScrollBehavior;
