import { useEffect, useState } from 'react';

// Same breakpoint as Tailwind's `md`, so CSS and JS agree on what a phone is.
const QUERY = '(max-width: 767px)';

export const isPhoneNow = () => window.matchMedia(QUERY).matches;

export const useIsPhone = () => {
  const [isPhone, setIsPhone] = useState(isPhoneNow);

  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setIsPhone(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isPhone;
};
