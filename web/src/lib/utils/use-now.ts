import { useSyncExternalStore } from "react";

// a ticking clock as an "external store": re-renders once a second in the browser
function subscribe(onTick: () => void) {
  const t = setInterval(onTick, 1000);
  return () => clearInterval(t);
}

// whole seconds, so the value only changes once a second (react needs it stable between ticks)
const nowInSeconds = () => Math.floor(Date.now() / 1000);

// no clock on the server, so null there (keeps server and browser html the same)
const noClockOnServer = () => null;

// current time in whole seconds, or null on the server
export function useNow() {
  return useSyncExternalStore(subscribe, nowInSeconds, noClockOnServer);
}
