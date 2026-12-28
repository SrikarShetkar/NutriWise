import { useSyncExternalStore } from 'react';

const mobile = window.matchMedia('(max-width: 1023px)');
function subscribe(update: () => void) {
  mobile.addEventListener('change', update);
  return () => mobile.removeEventListener('change', update);
}

export function useMobile() {
  return useSyncExternalStore(subscribe, () => mobile.matches);
}
