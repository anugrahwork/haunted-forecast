// src/components/ShareButton.jsx
import { useState, useEffect, useRef } from 'react';
import { Share } from 'lucide-react';

export default function ShareButton({ city }) {
  const [toast, setToast] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const copyWithFallback = async (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fall through to legacy fallback
      }
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleShare = async () => {
    const url = new URL(window.location.href);
    const targetCity = city || url.searchParams.get('city') || '';
    if (targetCity) url.searchParams.set('city', targetCity);
    const shareUrl = url.toString();

    const ok = await copyWithFallback(shareUrl);
    if (!ok) return;

    setToast(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setToast(false), 2500);
  };

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={handleShare}
        className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#7B2CBF] text-[#E0E0E0] font-semibold border border-[#7B2CBF]/60 hover:bg-[#FF1E27] hover:border-[#FF1E27] transition shadow-lg shadow-[#7B2CBF]/30"
      >
        <Share size={18} />
        <span>Share Curse</span>
      </button>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="absolute left-1/2 -translate-x-1/2 top-full mt-3 whitespace-nowrap px-3 py-2 rounded-md bg-[#161224] text-[#00FFCC] text-sm border border-[#00FFCC]/40 shadow-lg shadow-black/50"
        >
          Curse link copied to clipboard
        </div>
      )}
    </div>
  );
}
