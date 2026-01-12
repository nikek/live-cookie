// Listeners scoped by a name
class ScopedListeners {
  private nameMap: Map<string, Set<() => void>> = new Map();

  subscribe(name: string, callback: () => void) {
    if (!this.nameMap.has(name)) {
      this.nameMap.set(name, new Set());
    }
    const listenerSet = this.nameMap.get(name)!;
    listenerSet.add(callback);

    // Return unsubscribe function
    return () => {
      listenerSet.delete(callback);
      let namedCount = listenerSet.size;

      // Clean up if no listeners left for this name
      if (listenerSet.size === 0) {
        this.nameMap.delete(name);
        namedCount = 0;
      }

      // Return counts
      return {
        namedCount,
        totalCount: this.nameMap.size,
      };
    };
  }

  notify(name: string) {
    if (!this.nameMap.has(name)) {
      return;
    }
    this.nameMap.get(name)!.forEach(callback => callback());
  }

  has = this.nameMap.has.bind(this.nameMap);
  hasListeners = () => this.nameMap.size > 0;
}

// Get cookie value from document.cookie, sync and blocking
function getCookieFromDocument(name: string): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [key, value] = cookie.trim().split('=');
    if (key === name) {
      return decodeURIComponent(value);
    }
  }
  return null;
}

// Keeps an up to date cached version of cookies that has a subscriber
// and notifies subscribers on changes only to the cookie subscribed to.
// If window.cookieStore is available, uses that to listen to changes
// otherwise falls back to polling document.cookie.
class CachedCookieStore {
  private cache: Map<string, string | null> = new Map();
  private listeners: ScopedListeners = new ScopedListeners();
  private hasCookieStore: boolean = this.detectCookieStoreSupport();
  private pollingIntervalId: ReturnType<typeof setInterval> | null = null;
  private previousValue: string = '';

  // WebKit reports having cookieStore but it's broken, so we need to test it
  private detectCookieStoreSupport(): boolean {
    if (!('cookieStore' in window)) {
      return false;
    }
    // WebKit/Safari has a broken/incomplete cookieStore implementation
    // Detect WebKit and force fallback
    const isWebKit = /WebKit/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
    if (isWebKit) {
      return false;
    }
    return true;
  }

  subscribe(name: string) {
    return (callback: () => void) => {
      if (this.listeners.hasListeners() === false) {
        this.setupBrowserListener();
      }

      const unsubscribe = this.listeners.subscribe(name, callback);

      return () => {
        const { namedCount, totalCount } = unsubscribe();

        // If no more listeners for this cookie, remove from cache
        if (!namedCount) {
          this.cache.delete(name);
        }
        // If no more listeners at all, teardown browser listener/polling
        if (!totalCount) {
          this.teardownBrowserListener();
        }
      };
    };
  }

  teardownBrowserListener() {
    if (this.hasCookieStore) {
      // Use Cookie Store API for modern browsers
      cookieStore.removeEventListener('change', this.handleChange);
    } else {
      // Fallback to polling for browsers without Cookie Store API
      if (this.pollingIntervalId) {
        clearInterval(this.pollingIntervalId);
        this.pollingIntervalId = null;
      }
    }
  }

  private _update = (name: string | undefined, currentValue: string | null) => {
    if (!name) return;
    if (this.listeners.has(name)) {
      this.cache.set(name, currentValue);
      this.listeners.notify(name);
    }
  };
  private _delete = (name: string | undefined) => {
    if (!name) return;
    if (this.listeners.has(name)) {
      this.cache.set(name, null);
      this.listeners.notify(name);
    }
  };

  handleChange = (event: CookieChangeEvent) => {
    event.changed.forEach(changedCookie => {
      this._update(changedCookie.name, changedCookie.value ?? null);
    });
    event.deleted.forEach(deletedCookie => {
      this._delete(deletedCookie.name);
    });
  };

  setupBrowserListener() {
    if (this.hasCookieStore) {
      // Use Cookie Store API for modern browsers
      cookieStore.addEventListener('change', this.handleChange);
    } else {
      // Fallback to polling for browsers without Cookie Store API
      this.pollingIntervalId = setInterval(() => {
        const currentValue = document.cookie;
        if (currentValue !== this.previousValue) {
          // Something changed in document.cookie
          this.previousValue = currentValue;
          // Parse cookies and check which ones changed
          const cookies = currentValue.split(';').map(c => c.trim());

          // Check for changed cookies
          for (const cookie of cookies) {
            const [name, value] = cookie.trim().split('=');
            const decodedValue = decodeURIComponent(value);
            if (this.cache.has(name) && this.cache.get(name) !== decodedValue) {
              this.cache.set(name, decodedValue);
              this.listeners.notify(name);
            }
          }

          // Check for deleted cookies
          for (const name of this.cache.keys()) {
            if (!cookies.some(c => c.startsWith(name + '='))) {
              this.cache.set(name, null);
              this.listeners.notify(name);
            }
          }
        }
      }, 1000);
    }
  }

  get(name: string): string | null {
    if (this.cache.has(name)) {
      return this.cache.get(name) || null;
    }
    const value = getCookieFromDocument(name);
    this.cache.set(name, value);
    return value;
  }

  // TODO: handle options like path, domain, expires, secure, sameSite
  // TODO: mimic Cookie Store API
  async set(name: string, value: string | null) {
    if (this.hasCookieStore) {
      await cookieStore.set(name, value ?? '');
    } else {
      document.cookie = `${name}=${encodeURIComponent(value ?? '')}`;
      // Update cache and notify listeners immediately for fallback mode
      const encodedValue = value ?? '';
      if (this.listeners.has(name)) {
        this.cache.set(name, encodedValue);
        this.listeners.notify(name);
      }
      // Update previousValue to reflect the change
      this.previousValue = document.cookie;
    }
  }

  async delete(name: string) {
    if (this.hasCookieStore) {
      await cookieStore.delete(name);
    } else {
      document.cookie = `${name}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      // Update cache and notify listeners immediately for fallback mode
      if (this.listeners.has(name)) {
        this.cache.set(name, null);
        this.listeners.notify(name);
      }
      // Update previousValue to reflect the change
      this.previousValue = document.cookie;
    }
  }
}

export const cachedCookieStore = new CachedCookieStore();
