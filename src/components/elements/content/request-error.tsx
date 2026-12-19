"use client";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { errorAction } from "@/lib/api/actionable-error";
export function RequestError(props: {
  message: string;
  status?: number | null;
  code?: string | null;
  requestId?: string | null;
}) {
  const t = useTranslations();
  const action = errorAction(props);
  return (
    <div className="min-w-0 text-sm break-words" role="alert">
      {action ? (
        <>
          {t(action.message)}{" "}
          <Link className="underline" href={action.href}>
            {t(action.label)}
          </Link>
        </>
      ) : (
        t("ERRORS.REQUEST_FAILED")
      )}
      <details>
        <summary className="cursor-pointer text-xs">
          {t("LOGS.TASK.DETAILS")}
        </summary>
        <pre className="max-h-40 overflow-auto text-xs break-all whitespace-pre-wrap">
          {[
            props.status && "HTTP " + props.status,
            props.code,
            props.requestId,
            props.message,
          ]
            .filter(Boolean)
            .join("\n")}
        </pre>
      </details>
    </div>
  );
}
