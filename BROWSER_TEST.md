# Browser Testing Setup

This setup allows you to test `observable-cookies.ts` in a real browser environment with full browser APIs.

## Quick Start

### Option 1: Run Automated Tests

Run the full test suite across all browsers (Chromium, Firefox, WebKit):

```bash
npm test
```

This will automatically start the dev server and run all tests headlessly. Tests are located in `src/observable-cookies.test.ts` colocated with the implementation.

To run tests in headed mode (see the browser):

```bash
npm test -- --headed
```

To run tests for a specific browser:

```bash
npm test -- --project=chromium
npm test -- --project=firefox
npm test -- --project=webkit
```

### Option 2: Manual Testing

If you just want to open the browser and play around:

```bash
# Start dev server
npm run dev

# Open http://localhost:5173/browser-test.html in your browser
# Open DevTools Console and you'll have access to cachedCookieStore
```

## Available Commands in Browser Console

Once the page is loaded, `cachedCookieStore` is available globally. Note that `set()` and `delete()` are async:

```javascript
// Get a cookie (synchronous)
cachedCookieStore.get('cookieName');

// Set a cookie (async)
await cachedCookieStore.set('cookieName', 'value');

// Delete a cookie (async)
await cachedCookieStore.delete('cookieName');

// Subscribe to cookie changes
const unsubscribe = cachedCookieStore.subscribe('cookieName')(() => {
  console.log('Cookie changed!');
  console.log('New value:', cachedCookieStore.get('cookieName'));
});

// Later, unsubscribe
unsubscribe();

// Test native cookie changes being detected
document.cookie = 'cookieName=newValue';
// If subscribed, you should see the change notification
```

## Files

- `browser-test.html` - Simple HTML page that loads observable-cookies for manual testing
- `src/observable-cookies.test.ts` - Playwright tests colocated with the implementation
- `playwright.config.ts` - Playwright configuration for cross-browser testing

## Browser Support

The library is tested and works in:

- ✅ Chromium/Chrome (uses Cookie Store API)
- ✅ Firefox (uses Cookie Store API)
- ✅ WebKit/Safari (uses document.cookie fallback due to broken Cookie Store API)
