// A row of choices, used in place of a dropdown on phones. Options are [value, label].
const ChipGroup = ({ label, options, value, onChange }) => (
  <fieldset>
    <legend className="mb-2 text-sm text-gray-300">{label}</legend>
    <div className="flex flex-wrap gap-1.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`min-h-[46px] rounded-lg border px-2.5 text-[15px] font-semibold ${
            v === value ? 'border-purple-400 bg-purple-700 text-white' : 'border-gray-600 bg-gray-800 text-gray-200'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  </fieldset>
);

export default ChipGroup;
