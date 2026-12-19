"use client";

import { trackEvent } from "@/lib/analytics";
import type {
  EnterpriseCta,
  EnterpriseInterest,
} from "@/lib/enterprise/contact-payload";
import { useLocale } from "next-intl";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  applyCtaIntent,
  INITIAL_INQUIRY_SELECTION,
  type InquirySelection,
} from "./contact-intent";

export const ENTERPRISE_CONTACT_ID = "contact";
export const ENTERPRISE_CONTACT_HEADING_ID = "enterprise-contact-heading";

type InquiryContext = {
  selection: InquirySelection;
  setSelection: Dispatch<SetStateAction<InquirySelection>>;
};

const Context = createContext<InquiryContext | null>(null);

export function useEnterpriseInquiry(): InquiryContext {
  const context = useContext(Context);
  if (!context) throw new Error("EnterpriseInquiryProvider is missing");
  return context;
}

/**
 * Holds the CTA context of the inquiry form for the whole page, in memory
 * only: a reload forgets it, and nothing reaches the URL or browser storage.
 */
export function EnterpriseInquiryProvider(props: { children: ReactNode }) {
  const locale = useLocale();
  const [selection, setSelection] = useState(INITIAL_INQUIRY_SELECTION);

  useEffect(() => {
    trackEvent("enterprise_view", { locale, source: "enterprise" });
  }, [locale]);

  return (
    <Context.Provider value={{ selection, setSelection }}>
      {props.children}
    </Context.Provider>
  );
}

/**
 * A link to the inquiry form that also tells the form where it was clicked
 * and which requirement to tick. Without JavaScript it is a plain in-page
 * anchor. It never submits anything.
 */
export function ContactCta(props: {
  cta: EnterpriseCta;
  interest?: EnterpriseInterest;
  className?: string;
  children: ReactNode;
}) {
  const locale = useLocale();
  const inquiry = useEnterpriseInquiry();

  return (
    <a
      href={`#${ENTERPRISE_CONTACT_ID}`}
      className={props.className}
      onClick={(event) => {
        event.preventDefault();
        inquiry.setSelection((current) =>
          applyCtaIntent(current, {
            cta: props.cta,
            interest: props.interest,
          }),
        );
        trackEvent("enterprise_cta_click", {
          locale,
          cta: props.cta,
          source: "enterprise",
        });
        const heading = document.getElementById(ENTERPRISE_CONTACT_HEADING_ID);
        if (!heading) return;
        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        heading.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
        heading.focus({ preventScroll: true });
      }}
    >
      {props.children}
    </a>
  );
}
