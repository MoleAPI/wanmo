"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import dynamic from "next/dynamic";

const Consents = dynamic(() =>
  import("@/components/pages/navbar/consents/consents-page").then(
    (m) => m.ConsentsPage,
  ),
);

export function ConsentsCard() {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="text-primary cursor-pointer text-sm">
        {t("CONSENT.MANAGE")}
      </summary>
      {open && <Consents embedded />}
    </details>
  );
}
