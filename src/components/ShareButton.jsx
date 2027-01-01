// src/components/ShareButton.jsx
import { useState, useEffect, useRef } from 'react';
import { Share } from 'lucide-react';

const MESSAGES = {
  copied: 'Curse link copied to clipboard',
  failed: 'The curse link could not be copied. Your browser blocked the clipboard.',
};

// Older browsers and some embedded views have no async clipboard API.
function copyWithTextarea(text, returnFocusTo) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '0';
  textarea.style.opacity = '0';
  try {
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
    // select() moved focus into the textarea; give it back.
    returnFocusTo?.focus();
  }
}

// `place` is the full "Name, Region, Country" label, so the recipient gets
// the same city rather than another place with the same name.
export default function ShareButton({ place }) {
  const [toast, setToast] = useState(null); // null | 'copied' | 'failed'
  const timeoutRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const copy = async (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fall through to the textarea fallback
      }
    }
    return copyWithTextarea(text, buttonRef.current);
  };

  const handleShare = async () => {
    const url = new URL(window.location.href);
    const targetCity = place || url.searchParams.get('city') || '';
    if (targetCity) url.searchParams.set('city', targetCity);

    const ok = await copy(url.toString());

    setToast(ok ? 'copied' : 'failed');
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setToast(null), ok ? 2500 : 6000);
  };

  return (
    <div className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleShare}
        className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#7B2CBF] text-[#E0E0E0] font-semibold border border-[#7B2CBF]/60 hover:bg-[#B3001B] hover:border-[#B3001B] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#00FFCC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0B14] transition shadow-lg shadow-[#7B2CBF]/30"
      >
        <Share size={18} aria-hidden="true" />
        <span>Share Curse</span>
      </button>

      {/* Always in the DOM so screen readers announce changes reliably. */}
      <div
        role="status"
        aria-live="polite"
        className={
          toast
            ? `absolute left-1/2 -translate-x-1/2 top-full mt-3 w-max max-w-[16rem] text-center px-3 py-2 rounded-md bg-[#161224] text-sm border shadow-lg shadow-black/50 ${
                toast === 'failed' ? 'text-[#FF1E27] border-[#FF1E27]/40' : 'text-[#00FFCC] border-[#00FFCC]/40'
              }`
            : 'sr-only'
        }
      >
        {toast ? MESSAGES[toast] : ''}
      </div>
    </div>
  );
}
