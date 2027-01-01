// src/components/CitySearch.jsx
import { useState } from 'react';
import { Search } from 'lucide-react';
import { MAX_QUERY_LENGTH } from '../services/openMeteo';

// Controlled by App so the box always shows the city that is loaded,
// including one that came from ?city= or from Back/Forward.
//
// While a search runs, the input and button are marked aria-disabled
// instead of disabled: a disabled element drops keyboard focus. Repeat
// submits are ignored until the search finishes.
export default function CitySearch({ value, onChange, onSearch, loading, inputRef }) {
  const [warning, setWarning] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (loading) return;
    const trimmed = value.trim();
    if (!trimmed) {
      setWarning('Please enter a valid city name.');
      return;
    }
    setWarning('');
    onSearch(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-xl mx-auto"
      aria-label="City search form"
    >
      <label htmlFor="city-search" className="sr-only">
        City name
      </label>
      <div className="mt-2 flex items-stretch gap-2">
        <input
          ref={inputRef}
          id="city-search"
          name="city"
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (warning) setWarning('');
          }}
          placeholder="Salem..."
          maxLength={MAX_QUERY_LENGTH}
          autoComplete="off"
          enterKeyHint="search"
          readOnly={loading}
          aria-disabled={loading ? 'true' : undefined}
          aria-invalid={warning ? 'true' : 'false'}
          aria-describedby={warning ? 'city-search-warning' : undefined}
          className="flex-1 min-w-0 px-4 py-3 rounded-lg bg-[#161224] text-[#E0E0E0] placeholder-[#A0A0B0] border border-white/10 focus:outline-hidden focus:ring-2 focus:ring-[#00FFCC] focus:border-[#00FFCC] aria-disabled:opacity-50 aria-disabled:cursor-not-allowed transition"
        />
        <button
          type="submit"
          aria-disabled={loading ? 'true' : undefined}
          className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#B3001B] text-[#E0E0E0] font-semibold border border-[#FF1E27]/40 hover:bg-[#7B2CBF] hover:border-[#7B2CBF] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#00FFCC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0B14] aria-disabled:opacity-50 aria-disabled:cursor-not-allowed transition shadow-lg shadow-[#FF1E27]/20"
        >
          <Search size={18} aria-hidden="true" />
          <span>Search</span>
        </button>
      </div>
      {warning && (
        <p
          id="city-search-warning"
          role="alert"
          className="mt-2 text-sm text-[#FF1E27]"
        >
          {warning}
        </p>
      )}
    </form>
  );
}
