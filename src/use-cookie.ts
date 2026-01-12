// import { useSyncExternalStore } from 'react';

// Initialize listener to keep polling active)
// export function useCookie(name: string, pollInterval = 1000): { value: string | null; setCookie: (value: string | ((prev: string | null) => string)) => void } {
//   const subscribe = (callback: () => void) => {
//     if (hasCookieStore) {
//       // Use Cookie Store API for modern browsers
//       const handleChange = (event: CookieChangeEvent) => {
//         const changedCookie = event.changed.find((c) => c.name === name);
//         const deletedCookie = event.deleted.find((c) => c.name === name);

//         if (changedCookie) {
//           cookieCache.set(name, changedCookie.value ?? null);
//           callback();
//         } else if (deletedCookie) {
//           cookieCache.set(name, null);
//           callback();
//         }
//       };

//       cookieStore.addEventListener('change', handleChange);

//       return () => {
//         cookieStore.removeEventListener('change', handleChange);
//       };
//     } else {
//       // Fallback to polling for browsers without Cookie Store API
//       let previousValue = getCookieFromCacheOrDocument(name);

//       const intervalId = setInterval(() => {
//         const currentValue = getCookieFromCacheOrDocument(name);
//         if (currentValue !== previousValue) {
//           previousValue = currentValue;
//           cookieCache.set(name, currentValue);
//           callback();
//         }
//       }, pollInterval);

//       return () => {
//         clearInterval(intervalId);
//       };
//     }
//   };

//   const getSnapshot = (): string | null => {
//     return getCookieFromCacheOrDocument(name);
//   };

//   return {
//     value: useSyncExternalStore(subscribe, getSnapshot),
//     setCookie: (value: string | ((prev: string | null) => string)) => {
//     const cookieValue = typeof value === 'function' ? value(getCookieFromCacheOrDocument(name)) : value;
//     document.cookie = `${name}=${encodeURIComponent(cookieValue)}; path=/; SameSite=Lax`;
//     cookieCache.set(name, cookieValue);
//     }
//   }
// }

// selma
