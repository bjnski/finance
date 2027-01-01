import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { t } from '@/i18n/t';

const COPIED_FOR_MS = 1500;

// A member's link code (their account id), selectable, with a Copy button.
export function LinkCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_FOR_MS);
    } catch {
      /* clipboard unavailable — the code is selectable */
    }
  }

  return (
    <div className="flex gap-2">
      <code className="flex-1 select-all break-all rounded-control bg-raised px-3 py-2.5 text-xs text-fg">{code}</code>
      <Button size="md" variant={copied ? 'secondary' : 'primary'} icon={copied ? 'check' : undefined} onClick={copy}>
        {copied ? t('Copied') : t('Copy')}
      </Button>
    </div>
  );
}
