import BottomSheet from './BottomSheet';
import { useInstallApp } from '../../hooks/useInstallApp';

const Steps = ({ items }) => (
  <ol className="list-decimal space-y-2 pl-5 text-[15px] text-gray-200">
    {items.map((text) => <li key={text}>{text}</li>)}
  </ol>
);

const InstallSheet = ({ onClose }) => {
  const { canPrompt, isIOS, install } = useInstallApp();

  return (
    <BottomSheet title="Install app" onClose={onClose}>
      <p className="mb-4 text-[15px] text-gray-300">
        The app opens from your home screen, full screen, without the browser bar.
      </p>
      {canPrompt && (
        <button
          type="button"
          onClick={async () => { await install(); onClose(); }}
          className="min-h-[52px] w-full rounded-lg bg-green-700 text-base font-bold text-white"
        >
          Install
        </button>
      )}
      {!canPrompt && isIOS && (
        <Steps items={['Open this page in Safari.', 'Tap the Share button.', 'Tap Add to Home Screen, then Add.']} />
      )}
      {!canPrompt && !isIOS && (
        <Steps items={['Open this page in Chrome.', 'Tap the three dots at the top right.', 'Tap Install app, or Add to Home screen.']} />
      )}
    </BottomSheet>
  );
};

export default InstallSheet;
