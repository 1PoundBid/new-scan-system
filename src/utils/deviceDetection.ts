export interface DeviceCapabilities {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  hasCamera: boolean;
  hasTorch: boolean;
  supportsVibration: boolean;
  touchEnabled: boolean;
  platform: string;
}

export async function detectDeviceCapabilities(): Promise<DeviceCapabilities> {
  const userAgent = navigator.userAgent.toLowerCase();
  const isMobile = /android|webos|iphone|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
  const isTablet = /(ipad|tablet|playbook|silk)|(android(?!.*mobile))/i.test(userAgent);
  const isDesktop = !isMobile && !isTablet;
  const touchEnabled = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const supportsVibration = 'vibrate' in navigator;

  let hasCamera = false;
  let hasTorch = false;

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    hasCamera = devices.some(device => device.kind === 'videoinput');

    if (hasCamera) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });

        const track = stream.getVideoTracks()[0];
        const capabilities = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
        hasTorch = !!capabilities.torch;

        stream.getTracks().forEach(track => track.stop());
      } catch (err) {
        console.warn('Could not check torch capability:', err);
      }
    }
  } catch (err) {
    console.warn('Could not enumerate devices:', err);
  }

  let platform = 'Unknown';
  if (/android/i.test(userAgent)) platform = 'Android';
  else if (/iphone|ipad|ipod/i.test(userAgent)) platform = 'iOS';
  else if (/mac/i.test(userAgent)) platform = 'macOS';
  else if (/win/i.test(userAgent)) platform = 'Windows';
  else if (/linux/i.test(userAgent)) platform = 'Linux';

  return {
    isMobile,
    isTablet,
    isDesktop,
    hasCamera,
    hasTorch,
    supportsVibration,
    touchEnabled,
    platform
  };
}

export function isCameraSupported(): boolean {
  return !!(
    navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia &&
    navigator.mediaDevices.enumerateDevices
  );
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function getViewportSize() {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    aspectRatio: window.innerWidth / window.innerHeight
  };
}

export function isLandscape(): boolean {
  return window.innerWidth > window.innerHeight;
}

export function getOrientation(): 'portrait' | 'landscape' {
  return isLandscape() ? 'landscape' : 'portrait';
}

export function vibrate(pattern: number | number[]) {
  if ('vibrate' in navigator) {
    navigator.vibrate(pattern);
  }
}

export function requestWakeLock(): Promise<WakeLockSentinel | null> {
  if ('wakeLock' in navigator) {
    return (navigator.wakeLock as { request: (type: string) => Promise<WakeLockSentinel> })
      .request('screen')
      .catch((err) => {
        console.warn('Wake lock failed:', err);
        return null;
      });
  }
  return Promise.resolve(null);
}
