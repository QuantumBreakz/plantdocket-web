"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { api, UploadError } from "@/client/upload";
import { button, inlineLink } from "../../../../tokens";

type Authorization = { url: string; versionId: string; filename: string };

const MESSAGES: Record<string, string> = {
  not_found: "This revision is no longer available to you.",
  object_unavailable: "This revision is temporarily unavailable. Operators have been alerted.",
  storage_unavailable: "File storage is unavailable or not configured yet.",
};

/**
 * Downloads one exact revision through the browser's download manager (F06). Each click asks
 * for a fresh 60-second authorization for the same pinned version, so a retry after expiry
 * or interruption never switches to a newer revision (F06-A02, A03).
 */
export function DownloadButton({
  fileId,
  versionId,
  csrfToken,
  label,
  variant = "inline",
}: {
  fileId: string;
  versionId: string;
  csrfToken: string;
  label: string;
  variant?: "primary" | "inline";
}) {
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });

  async function download() {
    setState({ busy: true });
    try {
      const auth = await api(csrfToken)<Authorization>("POST", `/v1/files/${fileId}/downloads`, { versionId });
      const a = document.createElement("a");
      a.href = auth.url; // attachment disposition: the browser saves it, the page stays
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setState({ busy: false });
    } catch (err) {
      const e = err instanceof UploadError ? err : new UploadError("network", "The connection was interrupted.");
      setState({ busy: false, error: (MESSAGES[e.code] ?? e.message) + (e.requestId ? ` (reference ${e.requestId})` : "") });
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={download}
        disabled={state.busy}
        className={variant === "primary" ? button : `${inlineLink} inline-flex items-center gap-1 disabled:opacity-60`}
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        {state.busy ? "Preparing…" : label}
      </button>
      {state.error && (
        <span role="alert" className="text-xs text-danger">
          {state.error}
        </span>
      )}
    </span>
  );
}
