import { describe, expect, it } from 'vitest';
import { isIosPhoneDevice, isPhoneOnlyDevice } from './pwa';

describe('isPhoneOnlyDevice', () => {
  it('detects iPhone in portrait and landscape as phone-only', () => {
    const iphonePortrait = {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      innerWidth: 390,
      innerHeight: 844,
      hasCoarsePointer: true,
      hasFinePointer: false,
    };
    expect(isPhoneOnlyDevice(iphonePortrait)).toBe(true);
    expect(isIosPhoneDevice(iphonePortrait)).toBe(true);
    expect(
      isPhoneOnlyDevice({
        ...iphonePortrait,
        innerWidth: 844,
        innerHeight: 390,
      }),
    ).toBe(true);
  });

  it('detects Android Mobile phones and rejects Android tablets', () => {
    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        maxTouchPoints: 5,
        innerWidth: 412,
        innerHeight: 915,
        hasCoarsePointer: true,
        userAgentDataMobile: true,
      }),
    ).toBe(true);

    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        maxTouchPoints: 5,
        innerWidth: 800,
        innerHeight: 1280,
        hasCoarsePointer: true,
        userAgentDataMobile: false,
      }),
    ).toBe(false);
  });

  it('excludes desktop browsers even when resized narrow and touch laptops', () => {
    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        maxTouchPoints: 10,
        innerWidth: 420,
        innerHeight: 780,
        hasCoarsePointer: false,
        hasFinePointer: true,
      }),
    ).toBe(false);

    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        maxTouchPoints: 0,
        innerWidth: 390,
        innerHeight: 800,
        hasCoarsePointer: false,
        hasFinePointer: true,
      }),
    ).toBe(false);
  });

  it('excludes iPads and already-installed standalone PWAs', () => {
    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        maxTouchPoints: 5,
        innerWidth: 820,
        innerHeight: 1180,
        hasCoarsePointer: true,
      }),
    ).toBe(false);

    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        maxTouchPoints: 5,
        innerWidth: 412,
        innerHeight: 915,
        hasCoarsePointer: true,
        isStandalone: true,
      }),
    ).toBe(false);

    expect(
      isPhoneOnlyDevice({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        maxTouchPoints: 5,
        innerWidth: 390,
        innerHeight: 844,
        hasCoarsePointer: true,
        isInstalled: true,
      }),
    ).toBe(false);
  });
});
