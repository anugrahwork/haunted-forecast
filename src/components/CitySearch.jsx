// src/components/CitySearch.jsx
import { useState } from 'react';
import { Search } from 'lucide-react';
import { MAX_QUERY_LENGTH } from '../services/openMeteo';

// Controlled by App so the box always shows the city that is loaded,
// including one that came from ?city= or from Back/Forward.
export default function CitySearch({ value, onChange, onSearch, loading }) {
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
      className="w-full max-w-xl mx-auto space-y-2"
      aria-label="City search form"
    >
      <div className="flex items-stretch gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (warning) setWarning('');
          }}
          placeholder="Salem..."
          maxLength={MAX_QUERY_LENGTH}
          disabled={loading}
          aria-invalid={warning ? 'true' : 'false'}
          aria-describedby={warning ? 'city-search-warning' : undefined}
          className="flex-1 min-w-0 px-4 py-3 rounded-lg bg-[#161224] text-[#E0E0E0] placeholder-[#A0A0B0] border border-white/10 focus:outline-none focus:ring-2 focus:ring-[#00FFCC] focus:border-[#00FFCC] disabled:opacity-50 disabled:cursor-not-allowed transition"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#FF1E27] text-[#E0E0E0] font-semibold border border-[#FF1E27]/40 hover:bg-[#7B2CBF] hover:border-[#7B2CBF] disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg shadow-[#FF1E27]/20"
        >
          <Search size={18} />
          <span>Search</span>
        </button>
      </div>
      {warning && (
        <p
          id="city-search-warning"
          role="alert"
          className="text-sm text-[#FF1E27]"
        >
          {warning}
        </p>
      )}
    </form>
  );
}
