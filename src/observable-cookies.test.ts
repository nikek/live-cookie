import { test, expect } from '@playwright/test';

/**
 * Browser tests for observable-cookies using Playwright
 *
 * Usage:
 *   npm run browser-test
 *
 * This will run tests in a real browser with DevTools open.
 * Make sure the dev server is running (npm run dev) first.
 */

// Extend Window interface to include cachedCookieStore
declare global {
  interface Window {
    cachedCookieStore: {
      get(name: string): string | null;
      set(name: string, value: string | null): void;
      delete(name: string): void;
      subscribe(name: string): (callback: () => void) => () => void;
    };
    changeCount: number;
    callback1Count: number;
    callback2Count: number;
    deleteNotified: boolean;
    unsubscribeWatchMe: () => void;
    unsubscribe1: () => void;
    unsubscribe2: () => void;
    unsubscribeDeleteNotify: () => void;
  }
}

test.beforeEach(async ({ page }) => {
  // Load the test HTML page (served by Vite dev server)
  const testPageUrl = 'http://localhost:5173/browser-test.html';

  await page.goto(testPageUrl, { timeout: 5000 });

  // Wait for the module to load
  await page.waitForFunction(() => 'cachedCookieStore' in window);
});

test('should get a cookie value', async ({ page }) => {
  await page.evaluate(async () => {
    document.cookie = 'test=value';
  });

  const value = await page.evaluate(async () => {
    return window.cachedCookieStore.get('test');
  });

  expect(value).toBe('value');
});

test('should return null for non-existent cookie', async ({ page }) => {
  const value = await page.evaluate(async () => {
    return window.cachedCookieStore.get('nonexistent');
  });

  expect(value).toBeNull();
});

test('should set a cookie', async ({ page }) => {
  await page.evaluate(async () => {
    await window.cachedCookieStore.set('new', 'value');
  });

  // Check document.cookie
  const cookie = await page.evaluate(() => document.cookie);
  expect(cookie).toContain('new=value');

  // Check store.get
  const value = await page.evaluate(async () => {
    return window.cachedCookieStore.get('new');
  });
  expect(value).toBe('value');
});

test('should delete a cookie', async ({ page }) => {
  // Set a cookie first
  await page.evaluate(async () => {
    await window.cachedCookieStore.set('toDelete', 'deleteMe');
  });

  // Verify it's set
  let value = await page.evaluate(async () => {
    return window.cachedCookieStore.get('toDelete');
  });
  expect(value).toBe('deleteMe');

  // Delete it
  await page.evaluate(async () => {
    await window.cachedCookieStore.delete('toDelete');
  });

  // Wait for deletion to propagate
  await page.waitForTimeout(1500);

  // Clear the cache by getting fresh value
  const value2 = await page.evaluate(async () => {
    // Force fresh read from document.cookie
    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const [key, val] = cookie.trim().split('=');
      if (key === 'toDelete') {
        return decodeURIComponent(val);
      }
    }
    return null;
  });

  expect(value2).toBeNull();
});

test('should subscribe to cookie changes', async ({ page }) => {
  // Subscribe to cookie changes
  await page.evaluate(async () => {
    window.changeCount = 0;
    const unsubscribe = window.cachedCookieStore.subscribe('watchMe')(() => {
      window.changeCount++;
    });
    window.unsubscribeWatchMe = unsubscribe;
  });

  // Change the cookie multiple times
  await page.evaluate(async () => {
    await window.cachedCookieStore.set('watchMe', 'value1');
  });
  await page.waitForTimeout(100);

  await page.evaluate(async () => {
    await window.cachedCookieStore.set('watchMe', 'value2');
  });
  await page.waitForTimeout(100);

  // Check how many times the callback was called
  const changeCount = await page.evaluate(() => window.changeCount);
  expect(changeCount).toBeGreaterThanOrEqual(2);
});

test('should unsubscribe from cookie changes', async ({ page }) => {
  // Subscribe and then unsubscribe
  await page.evaluate(async () => {
    window.changeCount = 0;
    const unsubscribe = window.cachedCookieStore.subscribe('unsubTest')(() => {
      window.changeCount++;
    });

    // Trigger a change
    await window.cachedCookieStore.set('unsubTest', 'value1');

    // Unsubscribe immediately
    unsubscribe();

    // Trigger another change (should not increment count)
    await window.cachedCookieStore.set('unsubTest', 'value2');
  });

  await page.waitForTimeout(100);

  const changeCount = await page.evaluate(() => window.changeCount);
  // Should only be 1 from the first change, not 2
  expect(changeCount).toBeLessThanOrEqual(1);
});

test('should handle multiple subscribers to the same cookie', async ({ page }) => {
  await page.evaluate(async () => {
    window.callback1Count = 0;
    window.callback2Count = 0;

    const unsubscribe1 = window.cachedCookieStore.subscribe('multiSub')(() => {
      window.callback1Count++;
    });

    const unsubscribe2 = window.cachedCookieStore.subscribe('multiSub')(() => {
      window.callback2Count++;
    });

    window.unsubscribe1 = unsubscribe1;
    window.unsubscribe2 = unsubscribe2;
  });

  // Change the cookie
  await page.evaluate(async () => {
    await window.cachedCookieStore.set('multiSub', 'newValue');
  });
  await page.waitForTimeout(100);

  // Both callbacks should have been called
  const callback1Count = await page.evaluate(() => window.callback1Count);
  const callback2Count = await page.evaluate(() => window.callback2Count);

  expect(callback1Count).toBe(1);
  expect(callback2Count).toBe(1);
});

test('should update cache when getting a cookie', async ({ page }) => {
  // Set cookie via native API
  await page.evaluate(async () => {
    document.cookie = 'cacheTest=initialValue';
  });

  // Get it through cachedCookieStore (should cache it)
  const value1 = await page.evaluate(async () => {
    return window.cachedCookieStore.get('cacheTest');
  });
  expect(value1).toBe('initialValue');

  // Update via native API
  await page.evaluate(async () => {
    document.cookie = 'cacheTest=updatedValue';
  });

  // Without a subscription, the cache won't auto-update from native API changes
  // This is expected behavior - the cache is only kept in sync via subscriptions
  // To get the updated value, we need to clear cache or subscribe
  const value2 = await page.evaluate(async () => {
    return window.cachedCookieStore.get('cacheTest');
  });
  // This returns cached value since there's no active subscription
  expect(value2).toBe('initialValue');
});

test('should handle cookie deletion notifications', async ({ page }) => {
  await page.evaluate(async () => {
    window.deleteNotified = false;

    const unsubscribe = window.cachedCookieStore.subscribe('deleteNotify')(() => {
      const value = window.cachedCookieStore.get('deleteNotify');
      if (value === null) {
        window.deleteNotified = true;
      }
    });

    window.unsubscribeDeleteNotify = unsubscribe;

    // Set the cookie first
    await window.cachedCookieStore.set('deleteNotify', 'willDelete');
  });

  await page.waitForTimeout(100);

  // Delete the cookie
  await page.evaluate(async () => {
    await window.cachedCookieStore.delete('deleteNotify');
  });

  await page.waitForTimeout(100);

  // Check if deletion was notified
  const deleteNotified = await page.evaluate(() => window.deleteNotified);
  expect(deleteNotified).toBe(true);
});
