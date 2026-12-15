export type AdminDevice = {
  deviceType: 'Mobile' | 'Tablet' | 'Desktop' | 'Other';
  browser: 'Chrome' | 'Edge' | 'Firefox' | 'Safari' | 'Other';
  operatingSystem: 'iOS' | 'Android' | 'macOS' | 'Windows' | 'Linux' | 'Other';
};

export function adminDeviceFromUserAgent(userAgent: string | null): AdminDevice {
  const value = userAgent || '';
  const operatingSystem = /iPhone|iPad|iPod/i.test(value)
    ? 'iOS'
    : /Android/i.test(value)
      ? 'Android'
      : /Mac OS X/i.test(value)
        ? 'macOS'
        : /Windows NT/i.test(value)
          ? 'Windows'
          : /Linux/i.test(value)
            ? 'Linux'
            : 'Other';
  const deviceType = /iPad|Tablet/i.test(value)
    ? 'Tablet'
    : /Mobi|iPhone|Android/i.test(value)
      ? 'Mobile'
      : /Windows|Macintosh|Linux/i.test(value)
        ? 'Desktop'
        : 'Other';
  const browser = /Edg\//i.test(value)
    ? 'Edge'
    : /Firefox\//i.test(value)
      ? 'Firefox'
      : /Chrome\//i.test(value) || /CriOS\//i.test(value)
        ? 'Chrome'
        : /Safari\//i.test(value)
          ? 'Safari'
          : 'Other';
  return { deviceType, browser, operatingSystem };
}
