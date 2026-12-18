import { useEffect } from 'react';
import { FiX } from 'react-icons/fi';

const BottomSheet = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/70">
      <div className="min-h-10 flex-1" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex min-h-0 flex-col rounded-t-2xl bg-gray-800 px-4 pt-2 text-gray-100 phone-safe-bottom md:mx-auto md:w-full md:max-w-xl"
      >
        <div className="flex min-h-12 shrink-0 items-center">
          <h2 className="flex-1 text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid h-11 w-11 place-items-center text-gray-300">
            <FiX aria-hidden="true" className="text-xl" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto pb-5">{children}</div>
      </section>
    </div>
  );
};

export default BottomSheet;
