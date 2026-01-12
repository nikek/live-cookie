import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useCookie } from './use-cookie';

// Mock the Cookie Store API
const mockCookieStore = {
  get: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

// @ts-expect-error - cookieStore is not in global types but exists in browser
global.cookieStore = mockCookieStore;

describe('useCookie', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieStore.get.mockResolvedValue(null);
  });

  it('should return null initially when cookie does not exist', async () => {
    mockCookieStore.get.mockResolvedValue(null);

    const { result } = renderHook(() => useCookie('test-cookie'));

    expect(result.current).toBeNull();
  });

  it('should return cookie value when cookie exists', async () => {
    mockCookieStore.get.mockResolvedValue({ name: 'test-cookie', value: 'test-value' });

    const { result } = renderHook(() => useCookie('test-cookie'));

    console.log("🚀 ~ result.current:", result.current)
    await waitFor(() => {
      expect(result.current).toBe('test-value');
    });
  });

  it('should subscribe to cookie changes', () => {
    renderHook(() => useCookie('test-cookie'));

    expect(mockCookieStore.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('should unsubscribe on unmount', () => {
    const { unmount } = renderHook(() => useCookie('test-cookie'));

    unmount();

    expect(mockCookieStore.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('should update value when cookie changes', async () => {
    mockCookieStore.get.mockResolvedValue({ name: 'test-cookie', value: 'initial-value' });

    const { result } = renderHook(() => useCookie('test-cookie'));

    await waitFor(() => {
      expect(result.current).toBe('initial-value');
    });

    // Simulate cookie change event
    const changeHandler = mockCookieStore.addEventListener.mock.calls[0][1];
    changeHandler({
      changed: [{ name: 'test-cookie', value: 'updated-value' }],
      deleted: [],
    });

    await waitFor(() => {
      expect(result.current).toBe('updated-value');
    });
  });

  it('should set value to null when cookie is deleted', async () => {
    mockCookieStore.get.mockResolvedValue({ name: 'test-cookie', value: 'initial-value' });

    const { result } = renderHook(() => useCookie('test-cookie'));

    await waitFor(() => {
      expect(result.current).toBe('initial-value');
    });

    // Simulate cookie deletion event
    const changeHandler = mockCookieStore.addEventListener.mock.calls[0][1];
    changeHandler({
      changed: [],
      deleted: [{ name: 'test-cookie' }],
    });

    await waitFor(() => {
      expect(result.current).toBeNull();
    });
  });

  it('should ignore changes to other cookies', async () => {
    mockCookieStore.get.mockResolvedValue({ name: 'test-cookie', value: 'my-value' });

    const { result } = renderHook(() => useCookie('test-cookie'));

    await waitFor(() => {
      expect(result.current).toBe('my-value');
    });

    // Simulate change to a different cookie
    const changeHandler = mockCookieStore.addEventListener.mock.calls[0][1];
    changeHandler({
      changed: [{ name: 'other-cookie', value: 'other-value' }],
      deleted: [],
    });

    // Value should remain unchanged
    expect(result.current).toBe('my-value');
  });

  it('should handle multiple hook instances for different cookies', async () => {
    mockCookieStore.get.mockImplementation((name: string) => {
      if (name === 'cookie1') return Promise.resolve({ name: 'cookie1', value: 'value1' });
      if (name === 'cookie2') return Promise.resolve({ name: 'cookie2', value: 'value2' });
      return Promise.resolve(null);
    });

    const { result: result1 } = renderHook(() => useCookie('cookie1'));
    const { result: result2 } = renderHook(() => useCookie('cookie2'));

    await waitFor(() => {
      expect(result1.current).toBe('value1');
      expect(result2.current).toBe('value2');
    });
  });
});
