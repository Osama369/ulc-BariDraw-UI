import { FaBook, FaChartBar, FaFileAlt, FaSearch } from 'react-icons/fa';

// Ids are Layout's activeTab values.
const TABS = [
  { id: 'Sell Department', label: 'Sell', Icon: FaBook },
  { id: 'reports', label: 'Vouchers', Icon: FaFileAlt },
  { id: 'total-sale-report', label: 'Total sale', Icon: FaChartBar },
  { id: 'search-bundle', label: 'Search', Icon: FaSearch },
];

const MobileTabs = ({ activeTab, onChange }) => (
  <nav aria-label="Main" className="grid shrink-0 grid-cols-4 border-t border-gray-700 bg-gray-800 phone-safe-bottom">
    {TABS.map(({ id, label, Icon }) => (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        aria-current={activeTab === id ? 'page' : undefined}
        className={`phone-tab flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
          activeTab === id ? 'text-purple-300' : 'text-gray-400'
        }`}
      >
        <Icon aria-hidden="true" className="text-lg" />
        {label}
      </button>
    ))}
  </nav>
);

export default MobileTabs;
