import { useState } from "react";
import { useLanguage } from "../i18n/useLanguage";
import { CopyIcon } from "./Icons";

export default function CopyButton({ text }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked; the text is still on screen to select by hand.
    }
  };

  return (
    <button className="mini-button no-print" onClick={copy}>
      <CopyIcon width={14} height={14} /> {copied ? t("common.copied") : t("common.copy")}
    </button>
  );
}
