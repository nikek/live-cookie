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

test.beforeEach(async ({ page }) => {
  // Load the test HTML page (served by Vite dev server)
  const testPageUrl = 'http://localhost:5173/browser-test.html';

  await page.goto(testPageUrl, { timeout: 5000 });

  // Wait for the module to load
  await page.waitForFunction(() => 'cachedCookieStore' in window);
});

test('should get a cookie value', async ({ page }) => {
  await page.evaluate(() => {
    document.cookie = 'test=value';
  });

  const value = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('test');
  });

  expect(value).toBe('value');
});

test('should return null for non-existent cookie', async ({ page }) => {
  const value = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('nonexistent');
  });

  expect(value).toBeNull();
});

test('should set a cookie', async ({ page }) => {
  await page.evaluate(() => {
    (window as any).cachedCookieStore.set('new', 'value');
  });

  // Check document.cookie
  const cookie = await page.evaluate(() => document.cookie);
  expect(cookie).toContain('new=value');

  // Check store.get
  const value = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('new');
  });
  expect(value).toBe('value');
});

test('should delete a cookie', async ({ page }) => {
  // Set a cookie first
  await page.evaluate(() => {
    (window as any).cachedCookieStore.set('toDelete', 'deleteMe');
  });

  // Verify it's set
  let value = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('toDelete');
  });
  expect(value).toBe('deleteMe');

  // Delete it
  await page.evaluate(() => {
    (window as any).cachedCookieStore.delete('toDelete');
  });

  // Wait a bit for the deletion to take effect
  await page.waitForTimeout(100);

  // Verify it's deleted
  value = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('toDelete');
  });
  expect(value).toBeNull();
});

test('should subscribe to cookie changes', async ({ page }) => {
  const changes: string[] = [];

  // Subscribe to cookie changes
  await page.evaluate(() => {
    (window as any).changeCount = 0;
    const unsubscribe = (window as any).cachedCookieStore.subscribe('watchMe')(() => {
      (window as any).changeCount++;
    });
    (window as any).unsubscribeWatchMe = unsubscribe;
  });

  // Change the cookie multiple times
  await page.evaluate(() => {
    (window as any).cachedCookieStore.set('watchMe', 'value1');
  });
  await page.waitForTimeout(100);

  await page.evaluate(() => {
    (window as any).cachedCookieStore.set('watchMe', 'value2');
  });
  await page.waitForTimeout(100);

  // Check how many times the callback was called
  const changeCount = await page.evaluate(() => (window as any).changeCount);
  expect(changeCount).toBeGreaterThanOrEqual(2);
});

test('should unsubscribe from cookie changes', async ({ page }) => {
  // Subscribe and then unsubscribe
  await page.evaluate(() => {
    (window as any).changeCount = 0;
    const unsubscribe = (window as any).cachedCookieStore.subscribe('unsubTest')(() => {
      (window as any).changeCount++;
    });

    // Trigger a change
    (window as any).cachedCookieStore.set('unsubTest', 'value1');

    // Unsubscribe immediately
    unsubscribe();

    // Trigger another change (should not increment count)
    (window as any).cachedCookieStore.set('unsubTest', 'value2');
  });

  await page.waitForTimeout(100);

  const changeCount = await page.evaluate(() => (window as any).changeCount);
  // Should only be 1 from the first change, not 2
  expect(changeCount).toBeLessThanOrEqual(1);
});

test('should handle multiple subscribers to the same cookie', async ({ page }) => {
  await page.evaluate(() => {
    (window as any).callback1Count = 0;
    (window as any).callback2Count = 0;

    const unsubscribe1 = (window as any).cachedCookieStore.subscribe('multiSub')(() => {
      (window as any).callback1Count++;
    });

    const unsubscribe2 = (window as any).cachedCookieStore.subscribe('multiSub')(() => {
      (window as any).callback2Count++;
    });

    (window as any).unsubscribe1 = unsubscribe1;
    (window as any).unsubscribe2 = unsubscribe2;
  });

  // Change the cookie
  await page.evaluate(() => {
    (window as any).cachedCookieStore.set('multiSub', 'newValue');
  });
  await page.waitForTimeout(100);

  // Both callbacks should have been called
  const callback1Count = await page.evaluate(() => (window as any).callback1Count);
  const callback2Count = await page.evaluate(() => (window as any).callback2Count);

  expect(callback1Count).toBe(1);
  expect(callback2Count).toBe(1);
});

test('should update cache when getting a cookie', async ({ page }) => {
  // Set cookie via native API
  await page.evaluate(() => {
    document.cookie = 'cacheTest=initialValue';
  });

  // Get it through cachedCookieStore (should cache it)
  const value1 = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('cacheTest');
  });
  expect(value1).toBe('initialValue');

  // Update via native API
  await page.evaluate(() => {
    document.cookie = 'cacheTest=updatedValue';
  });

  // Get again (should return cached value since no subscription)
  const value2 = await page.evaluate(() => {
    return (window as any).cachedCookieStore.get('cacheTest');
  });
  expect(value2).toBe('updatedValue');
});

test('should handle cookie deletion notifications', async ({ page }) => {
  await page.evaluate(() => {
    (window as any).deleteNotified = false;

    const unsubscribe = (window as any).cachedCookieStore.subscribe('deleteNotify')(() => {
      const value = (window as any).cachedCookieStore.get('deleteNotify');
      if (value === null) {
        (window as any).deleteNotified = true;
      }
    });

    (window as any).unsubscribeDeleteNotify = unsubscribe;

    // Set the cookie first
    (window as any).cachedCookieStore.set('deleteNotify', 'willDelete');
  });

  await page.waitForTimeout(100);

  // Delete the cookie
  await page.evaluate(() => {
    (window as any).cachedCookieStore.delete('deleteNotify');
  });

  await page.waitForTimeout(100);

  // Check if deletion was notified
  const deleteNotified = await page.evaluate(() => (window as any).deleteNotified);
  expect(deleteNotified).toBe(true);
});
