/**
 * Google Analytics 4 (GA4) & Microsoft Clarity Analytics Service
 * Full-coverage tracking for page views, per-page & session active usage time,
 * device brand/model/browser/OS, approximate IP & permissioned GPS location,
 * Consent Mode v2, and non-PII cross-device user linking.
 */

import { getApiBaseUrl } from './utils';

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    clarity?: any;
  }
}

export interface DeviceProfile {
  device_type: 'Mobile' | 'Tablet' | 'Desktop';
  device_brand: string;
  device_model: string;
  device_name: string;
  browser_name: string;
  browser_version: string;
  operating_system: string;
  os_version: string;
  os_skin: string;
  screen_resolution: string;
  device_pixel_ratio: number;
  language: string;
  timezone: string;
  connection_type: string;
}

export interface LocationSyncPayload {
  access: 'granted' | 'denied' | 'prompt' | 'error';
  source?: 'gps' | 'ip_approx' | 'unknown';
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  country?: string;
  state?: string;
  city?: string;
  org?: string;
}

// Initialization & state flags
let isInitialized = false;
let cachedDeviceProfile: DeviceProfile | null = null;
let currentPagePath = '';
let currentPageTitle = '';
let currentPageMaxScroll = 0;

// Active-tab-only engagement timing (excludes background/minimized tab time)
let activeSegmentStartMs: number | null = null;
let currentPageAccumulatedMs = 0;
let totalSessionAccumulatedMs = 0;
let pendingEngagementDeltaMs = 0;
let lastFlushedAtMs = 0;

// Track recorded scroll depths per page view
const recordedScrollDepths = new Set<number>();

// Dynamic Measurement ID (loaded from build-time VITE_GA_MEASUREMENT_ID or runtime /api/config/analytics secret)
let activeMeasurementId = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim().toUpperCase();
let activeClarityId = (import.meta.env.VITE_CLARITY_ID || 'q16shj73on').trim();
let gaBootstrappedForId = '';
let sessionTrackingSetup = false;
let pendingInitialPageView: { path: string; title?: string } | null = null;
const pendingEarlyEvents: Array<{ name: string; params: Record<string, any> }> = [];

const IP_CACHE_KEY = 'gravity_ip_geo_cache_v1';
const IP_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Extracts non-PII email domain (never send raw email addresses to GA4).
 */
function extractEmailDomain(email?: string): string {
  if (!email || !email.includes('@')) return 'unknown';
  return email.split('@')[1].trim().toLowerCase() || 'unknown';
}

/**
 * Synchronously parses device brand, model, browser name/version, OS, and OS skin from navigator.userAgent.
 */
export function parseDeviceFromUserAgent(): DeviceProfile {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let browser_name = 'Unknown';
  let browser_version = 'Unknown';
  let operating_system = 'Unknown';
  let os_version = 'Unknown';
  let os_skin = 'Standard';
  let device_brand = 'Unknown';
  let device_model = 'Unknown Device';

  // 1. Browser Detection (order matters: Edge/Opera/Samsung/Brave before Chrome before Safari)
  if (/SamsungBrowser\/([\d.]+)/i.test(ua)) {
    browser_name = 'Samsung Internet';
    browser_version = ua.match(/SamsungBrowser\/([\d.]+)/i)?.[1] || 'Unknown';
  } else if (/OPR\/([\d.]+)/.test(ua) || /Opera\/([\d.]+)/.test(ua)) {
    browser_name = 'Opera';
    browser_version = ua.match(/(?:OPR|Opera)\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/Edg(?:A|iOS)?\/([\d.]+)/.test(ua)) {
    browser_name = 'Microsoft Edge';
    browser_version = ua.match(/Edg(?:A|iOS)?\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/Brave/i.test(ua) || ((navigator as any).brave && typeof (navigator as any).brave.isBrave === 'function')) {
    browser_name = 'Brave';
    browser_version = ua.match(/Chrome\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/CriOS\/([\d.]+)/.test(ua)) {
    browser_name = 'Google Chrome (iOS)';
    browser_version = ua.match(/CriOS\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/FxiOS\/([\d.]+)/.test(ua)) {
    browser_name = 'Mozilla Firefox (iOS)';
    browser_version = ua.match(/FxiOS\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/Chrome\/([\d.]+)/.test(ua)) {
    browser_name = 'Google Chrome';
    browser_version = ua.match(/Chrome\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/Firefox\/([\d.]+)/.test(ua)) {
    browser_name = 'Mozilla Firefox';
    browser_version = ua.match(/Firefox\/([\d.]+)/)?.[1] || 'Unknown';
  } else if (/Safari\/([\d.]+)/.test(ua)) {
    browser_name = 'Safari';
    browser_version = ua.match(/Version\/([\d.]+)/)?.[1] || 'Unknown';
  }

  // 2. Operating System, Brand, Model, and Skin Detection
  if (/Windows NT ([\d.]+)/i.test(ua)) {
    operating_system = 'Windows';
    const ntVer = ua.match(/Windows NT ([\d.]+)/i)?.[1] || '';
    os_version = ntVer === '10.0' ? '10/11' : ntVer === '6.3' ? '8.1' : ntVer === '6.2' ? '8' : ntVer || 'Unknown';
    os_skin = 'Windows Fluent UI';
    device_brand = /Surface/i.test(ua) ? 'Microsoft' : 'Windows PC';
    device_model = /Surface/i.test(ua) ? 'Surface' : 'Windows PC';
  } else if (/CrOS/i.test(ua)) {
    operating_system = 'ChromeOS';
    os_skin = 'ChromeOS';
    device_brand = 'Google / Chromebook';
    device_model = 'Chromebook';
  } else if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) {
    operating_system = 'iOS';
    os_version = (ua.match(/OS ([\d_]+)/i)?.[1] || 'Unknown').replace(/_/g, '.');
    os_skin = 'iOS';
    device_brand = 'Apple';
    if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) {
      device_model = 'iPad';
      operating_system = 'iPadOS';
    } else if (/iPhone/i.test(ua)) {
      device_model = 'iPhone';
    } else {
      device_model = 'iPod';
    }
  } else if (/Macintosh/i.test(ua)) {
    operating_system = 'macOS';
    os_version = (ua.match(/Mac OS X ([\d_]+)/i)?.[1] || 'Unknown').replace(/_/g, '.');
    os_skin = 'macOS';
    device_brand = 'Apple';
    device_model = 'Mac';
  } else if (/Android\s?([\d.]*)/i.test(ua)) {
    operating_system = 'Android';
    os_version = ua.match(/Android\s?([\d.]+)/i)?.[1] || 'Unknown';
    device_brand = 'Android';
    device_model = 'Android Device';

    if (/Samsung|SM-|SAMSUNG/i.test(ua)) {
      device_brand = 'Samsung';
      os_skin = 'One UI';
      device_model = ua.match(/SM-[A-Z0-9]+/i)?.[0] || 'Galaxy Device';
    } else if (/OnePlus/i.test(ua) || /CPH2449|CPH2417|NE2213|KB2003|LE2113|DE2117/i.test(ua)) {
      device_brand = 'OnePlus';
      os_skin = 'OxygenOS';
      device_model = ua.match(/(OnePlus\s?[A-Za-z0-9]+)|(CPH2[0-9]{3})/i)?.[0] || 'OnePlus Phone';
    } else if (/Nothing|A063|A065|A142/i.test(ua)) {
      device_brand = 'Nothing';
      os_skin = 'Nothing OS';
      device_model = ua.match(/(A063|A065|A142|Nothing\s?[A-Za-z0-9]+)/i)?.[0] || 'Nothing Phone';
    } else if (/Vivo|Funtouch|OriginOS/i.test(ua)) {
      device_brand = 'Vivo';
      os_skin = /OriginOS/i.test(ua) ? 'OriginOS' : 'Funtouch OS';
      device_model = ua.match(/vivo\s?([A-Za-z0-9_]+)/i)?.[0] || ua.match(/V2[0-9]{3}[A-Z]?/i)?.[0] || 'Vivo Phone';
    } else if (/iQOO/i.test(ua)) {
      device_brand = 'iQOO';
      os_skin = 'Funtouch OS';
      device_model = ua.match(/iQOO\s?[A-Za-z0-9_]+/i)?.[0] || 'iQOO Phone';
    } else if (/Xiaomi|Redmi|POCO|MIUI|HyperOS/i.test(ua)) {
      device_brand = /Redmi/i.test(ua) ? 'Redmi' : /POCO/i.test(ua) ? 'POCO' : 'Xiaomi';
      os_skin = /HyperOS/i.test(ua) ? 'HyperOS' : 'MIUI';
      device_model = ua.match(/(Xiaomi\s?[A-Za-z0-9_\-\s]+)|(Redmi\s?[A-Za-z0-9_\-\s]+)|(POCO\s?[A-Za-z0-9_\-\s]+)/i)?.[0]?.trim() || 'Xiaomi Phone';
    } else if (/Oppo|ColorOS/i.test(ua)) {
      device_brand = 'Oppo';
      os_skin = 'ColorOS';
      device_model = ua.match(/OPPO\s?([A-Za-z0-9_]+)/i)?.[0] || 'Oppo Phone';
    } else if (/Realme|RMX[0-9]{4}/i.test(ua)) {
      device_brand = 'Realme';
      os_skin = 'Realme UI';
      device_model = ua.match(/RMX[0-9]{4}/i)?.[0] || 'Realme Phone';
    } else if (/Pixel/i.test(ua)) {
      device_brand = 'Google';
      os_skin = 'Pixel UI';
      device_model = ua.match(/Pixel\s?[0-9a-zA-Z\s]+/i)?.[0]?.trim() || 'Pixel Phone';
    } else if (/Huawei|HUAWEI|EMUI|HarmonyOS/i.test(ua)) {
      device_brand = 'Huawei';
      os_skin = /HarmonyOS/i.test(ua) ? 'HarmonyOS' : 'EMUI';
      device_model = ua.match(/HUAWEI\s?[A-Za-z0-9_\-]+/i)?.[0] || 'Huawei Device';
    } else if (/Motorola|Moto/i.test(ua)) {
      device_brand = 'Motorola';
      os_skin = 'Hello UI / My UX';
      device_model = ua.match(/Moto\s?[A-Za-z0-9_\-\s]+/i)?.[0]?.trim() || 'Motorola Phone';
    } else {
      os_skin = 'Android';
      const match = ua.match(/Android\s?[0-9.]+;\s?([^;)]+)/);
      if (match && match[1] && match[1].trim() !== 'K') {
        device_model = match[1].trim();
      }
    }
  } else if (/Linux/i.test(ua)) {
    operating_system = 'Linux';
    os_skin = 'Linux Desktop';
    device_brand = 'Linux PC';
    device_model = 'Linux Computer';
  }

  let device_type: 'Mobile' | 'Tablet' | 'Desktop' = 'Desktop';
  if (/Tablet|iPad|PlayBook/i.test(ua) || (operating_system === 'iPadOS')) {
    device_type = 'Tablet';
  } else if (/Mobi|Android|iPhone|iPod/i.test(ua)) {
    device_type = 'Mobile';
  }

  const device_name =
    device_model.toLowerCase().includes(device_brand.toLowerCase()) || device_brand === 'Unknown'
      ? device_model
      : `${device_brand} ${device_model}`;

  const conn = typeof navigator !== 'undefined' ? (navigator as any).connection : null;

  return {
    device_type,
    device_brand,
    device_model,
    device_name,
    browser_name,
    browser_version,
    operating_system,
    os_version,
    os_skin,
    screen_resolution: typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : 'unknown',
    device_pixel_ratio: typeof window !== 'undefined' ? Number((window.devicePixelRatio || 1).toFixed(2)) : 1,
    language: typeof navigator !== 'undefined' ? navigator.language || 'en' : 'en',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    connection_type: conn?.effectiveType?.toUpperCase() || 'UNKNOWN',
  };
}

/**
 * Infers manufacturer brand from an Android Client Hints hardware model code.
 */
function inferBrandFromModel(model: string, fallbackBrand: string): { brand: string; skin?: string } {
  const m = model.trim();
  if (/^SM-/i.test(m) || /^GT-/i.test(m) || /Galaxy/i.test(m)) return { brand: 'Samsung', skin: 'One UI' };
  if (/^Pixel/i.test(m)) return { brand: 'Google', skin: 'Pixel UI' };
  if (/^(CPH2|NE2|KB2|LE2|DE2|IN2|OnePlus)/i.test(m)) return { brand: 'OnePlus', skin: 'OxygenOS' };
  if (/^RMX/i.test(m)) return { brand: 'Realme', skin: 'Realme UI' };
  if (/^(M2|220|230|240|Redmi|POCO|Xiaomi|Mi\s)/i.test(m)) {
    return {
      brand: /Redmi/i.test(m) ? 'Redmi' : /POCO/i.test(m) ? 'POCO' : 'Xiaomi',
      skin: 'HyperOS / MIUI',
    };
  }
  if (/^(V2\d{3}|vivo)/i.test(m)) return { brand: 'Vivo', skin: 'Funtouch OS' };
  if (/^(I2\d{3}|iQOO)/i.test(m)) return { brand: 'iQOO', skin: 'Funtouch OS' };
  if (/^(CPH|OPPO)/i.test(m)) return { brand: 'Oppo', skin: 'ColorOS' };
  if (/^(A063|A065|A142|Nothing)/i.test(m)) return { brand: 'Nothing', skin: 'Nothing OS' };
  if (/^(moto|XT\d{4})/i.test(m)) return { brand: 'Motorola', skin: 'Hello UI' };
  if (/^(ASUS|AI2)/i.test(m)) return { brand: 'Asus', skin: 'ZenUI' };
  return { brand: fallbackBrand };
}

/**
 * Persists device profile into localStorage and syncs GA4 user_properties.
 */
function persistDeviceProfile(profile: DeviceProfile): void {
  cachedDeviceProfile = profile;
  try {
    localStorage.setItem('gravity_device_type', profile.device_type);
    localStorage.setItem('gravity_device_brand', profile.device_brand);
    localStorage.setItem('gravity_device_model', profile.device_model);
    localStorage.setItem('gravity_device_name', profile.device_name);
    localStorage.setItem('gravity_browser_name', profile.browser_name);
    localStorage.setItem('gravity_browser_version', profile.browser_version);
    localStorage.setItem('gravity_os', profile.operating_system);
    localStorage.setItem('gravity_os_version', profile.os_version);
    localStorage.setItem('gravity_os_skin', profile.os_skin);
  } catch {
    // ignore storage restrictions
  }
}

/**
 * Asynchronously enriches device profile via Chromium User-Agent Client Hints (gets exact Android model & OS version),
 * approximate IP location (for all pages, not just SpeedTest), and refreshes GPS if permission is already granted.
 */
async function enrichDeviceAndLocationAsync(): Promise<void> {
  const baseProfile = cachedDeviceProfile || parseDeviceFromUserAgent();
  const enriched: DeviceProfile = { ...baseProfile };

  // 1. High-Entropy Client Hints (Chromium: exact Android model name, platform version, full browser version)
  try {
    const uaData = (navigator as any).userAgentData;
    if (uaData && typeof uaData.getHighEntropyValues === 'function') {
      const hints = await uaData.getHighEntropyValues([
        'model',
        'platform',
        'platformVersion',
        'fullVersionList',
        'mobile',
      ]);

      if (hints.model && typeof hints.model === 'string' && hints.model.trim()) {
        enriched.device_model = hints.model.trim();
        const inferred = inferBrandFromModel(enriched.device_model, enriched.device_brand);
        enriched.device_brand = inferred.brand;
        if (inferred.skin) enriched.os_skin = inferred.skin;
      }

      if (hints.platform && typeof hints.platform === 'string') {
        if (hints.platform === 'Windows' && hints.platformVersion) {
          const major = parseInt(String(hints.platformVersion).split('.')[0], 10);
          if (!isNaN(major)) {
            enriched.os_version = major >= 13 ? '11' : '10';
          }
        } else if (hints.platformVersion) {
          enriched.os_version = String(hints.platformVersion);
        }
      }

      if (Array.isArray(hints.fullVersionList)) {
        const realBrand = hints.fullVersionList.find(
          (b: any) => b?.brand && !/Not.*Brand|Chromium/i.test(b.brand)
        );
        if (realBrand?.brand) {
          enriched.browser_name = realBrand.brand;
          if (realBrand.version) {
            enriched.browser_version = String(realBrand.version).split('.')[0];
          }
        }
      }

      enriched.device_name =
        enriched.device_model.toLowerCase().includes(enriched.device_brand.toLowerCase()) ||
        enriched.device_brand === 'Unknown'
          ? enriched.device_model
          : `${enriched.device_brand} ${enriched.device_model}`;
    }
  } catch {
    // Client Hints unavailable or blocked — base UA parsing remains intact
  }

  persistDeviceProfile(enriched);

  // 2. Approximate IP-based Location (app-wide fallback, cached 30 min in sessionStorage)
  let approxCountry = localStorage.getItem('gravity_geo_country') || '';
  let approxState = localStorage.getItem('gravity_geo_state') || '';
  let approxCity = localStorage.getItem('gravity_geo_city') || '';
  let approxOrg = localStorage.getItem('gravity_geo_org') || '';

  try {
    let needsIpFetch = !approxCountry || !approxCity;
    const rawCache = sessionStorage.getItem(IP_CACHE_KEY);
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      if (parsed?.ts && Date.now() - parsed.ts < IP_CACHE_TTL_MS && parsed.country) {
        approxCountry = parsed.country;
        approxState = parsed.state || '';
        approxCity = parsed.city || '';
        approxOrg = parsed.org || '';
        needsIpFetch = false;
      }
    }

    if (needsIpFetch) {
      let fetched: { country?: string; state?: string; city?: string; org?: string; lat?: number; lng?: number } | null = null;
      try {
        const res = await fetch('https://ipapi.co/json/', { mode: 'cors' });
        if (res.ok) {
          const data = await res.json();
          if (data && !data.error) {
            fetched = {
              country: data.country_name || '',
              state: data.region || '',
              city: data.city || '',
              org: data.org || '',
              lat: typeof data.latitude === 'number' ? data.latitude : undefined,
              lng: typeof data.longitude === 'number' ? data.longitude : undefined,
            };
          }
        }
      } catch {
        // try secondary free IP lookup
      }

      if (!fetched) {
        try {
          const res = await fetch('https://freeipapi.com/api/json');
          if (res.ok) {
            const data = await res.json();
            fetched = {
              country: data.countryName || '',
              state: data.regionName || '',
              city: data.cityName || '',
              org: data.isp || '',
              lat: typeof data.latitude === 'number' ? data.latitude : undefined,
              lng: typeof data.longitude === 'number' ? data.longitude : undefined,
            };
          }
        } catch {
          // GA4 still resolves IP location server-side automatically
        }
      }

      if (fetched) {
        approxCountry = fetched.country || approxCountry;
        approxState = fetched.state || approxState;
        approxCity = fetched.city || approxCity;
        approxOrg = fetched.org || approxOrg;
        if (approxCountry) localStorage.setItem('gravity_geo_country', approxCountry);
        if (approxState) localStorage.setItem('gravity_geo_state', approxState);
        if (approxCity) localStorage.setItem('gravity_geo_city', approxCity);
        if (approxOrg) localStorage.setItem('gravity_geo_org', approxOrg);
        if (typeof fetched.lat === 'number' && typeof fetched.lng === 'number') {
          localStorage.setItem(
            'gravity_geo_approx_loc',
            JSON.stringify({ lat: Number(fetched.lat.toFixed(2)), lng: Number(fetched.lng.toFixed(2)) })
          );
        }
        sessionStorage.setItem(
          IP_CACHE_KEY,
          JSON.stringify({ country: approxCountry, state: approxState, city: approxCity, org: approxOrg, ts: Date.now() })
        );
      }
    }
  } catch {
    // ignore storage/network failures
  }

  // 3. Silently refresh GPS ONLY if browser permission is ALREADY granted (never shows unsolicited popups)
  // Full GPS stays local for app features; GA4 receives only ToS-safe ~5km coarse area + city/locality names.
  try {
    if ('permissions' in navigator && 'geolocation' in navigator) {
      const perm = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      if (perm.state === 'granted') {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              localStorage.setItem('gravity_geo_status', 'granted');
              localStorage.setItem(
                'gravity_geo_loc',
                JSON.stringify({
                  lat: Number(pos.coords.latitude.toFixed(4)),
                  lng: Number(pos.coords.longitude.toFixed(4)),
                  accuracy: Math.round(pos.coords.accuracy),
                })
              );
              await resolveCoarseLocalityFromGps(pos.coords.latitude, pos.coords.longitude);
              resolve();
            },
            () => resolve(),
            { enableHighAccuracy: true, timeout: 4000, maximumAge: 300000 }
          );
        });
      }
    }
  } catch {
    // Permissions API not supported in some browsers (e.g. older Safari)
  }

  // 4. Push complete device + location traits into GA4 User Properties (user-scoped dimensions)
  pushUserEnvironmentProperties();
}

/**
 * Rounds coordinates to a ~5 km area grid (0.05 degrees) so GA4 never receives
 * pinpoint personal location coordinates (strict GA4 Terms of Service compliance).
 */
export function roundCoordToCoarseArea(coord: number): number {
  return Number((Math.round(coord * 20) / 20).toFixed(2));
}

/**
 * Resolves city/locality/state/country from a permissioned GPS fix (cached per session)
 * so GA4 receives accurate regional/locality analytics without pinpoint GPS coordinates.
 */
async function resolveCoarseLocalityFromGps(lat: number, lng: number): Promise<void> {
  const coarseLat = roundCoordToCoarseArea(lat);
  const coarseLng = roundCoordToCoarseArea(lng);
  const cacheKey = `gravity_gps_locality_${coarseLat}_${coarseLng}`;

  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed.locality) localStorage.setItem('gravity_geo_locality', parsed.locality);
      if (parsed.city) localStorage.setItem('gravity_geo_city', parsed.city);
      if (parsed.state) localStorage.setItem('gravity_geo_state', parsed.state);
      if (parsed.country) localStorage.setItem('gravity_geo_country', parsed.country);
      return;
    }

    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(coarseLat)}&longitude=${encodeURIComponent(coarseLng)}&localityLanguage=en`
    );
    if (!res.ok) return;
    const data = await res.json();
    const locality = data.locality || data.city || '';
    const city = data.city || data.locality || '';
    const state = data.principalSubdivision || '';
    const country = data.countryName || '';

    if (locality) localStorage.setItem('gravity_geo_locality', locality);
    if (city) localStorage.setItem('gravity_geo_city', city);
    if (state) localStorage.setItem('gravity_geo_state', state);
    if (country) localStorage.setItem('gravity_geo_country', country);

    sessionStorage.setItem(cacheKey, JSON.stringify({ locality, city, state, country }));
  } catch {
    // Fallback to IP-derived city/state/country silently
  }
}

/**
 * Syncs current device + location attributes into GA4 user_properties (within GA4's 25 user-property limit).
 */
function pushUserEnvironmentProperties(): void {
  if (!activeMeasurementId || !window.gtag) return;
  const profile = cachedDeviceProfile || parseDeviceFromUserAgent();
  const loc = getLatestLocationParams();

  try {
    window.gtag('set', 'user_properties', {
      device_type: profile.device_type,
      device_brand: profile.device_brand,
      device_model: profile.device_model,
      device_name: profile.device_name,
      browser_name: profile.browser_name,
      browser_version: profile.browser_version,
      operating_system: profile.operating_system,
      os_version: profile.os_version,
      os_skin: profile.os_skin,
      screen_resolution: profile.screen_resolution,
      user_timezone: profile.timezone,
      connection_type: profile.connection_type,
      location_access: loc.location_access || 'prompt',
      location_source: loc.location_source || 'ip_approx',
      approx_country: loc.approx_country || 'Unknown',
      approx_state: loc.approx_state || 'Unknown',
      approx_city: loc.approx_city || 'Unknown',
      ...(loc.location_locality ? { location_locality: loc.location_locality } : {}),
    });
  } catch (err) {
    console.warn('[Analytics] Failed to sync user properties:', err);
  }
}

/**
 * Reads saved cookie preferences from localStorage for GA4 Consent Mode v2.
 */
function getStoredConsentState(): { analytics: boolean; advertising: boolean } {
  try {
    const raw = localStorage.getItem('gv-cookie-consent');
    if (!raw) return { analytics: true, advertising: true };
    if (raw === 'declined' || raw === 'essential_only') {
      return { analytics: false, advertising: false };
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        analytics: parsed.analytics !== false,
        advertising: parsed.advertising !== false,
      };
    }
  } catch {
    // default granted
  }
  return { analytics: true, advertising: true };
}

/**
 * Updates Google Consent Mode v2 when the user changes cookie preferences.
 */
export function updateAnalyticsConsent(analyticsGranted: boolean, adsGranted: boolean): void {
  initializeAnalytics();
  if (window.gtag) {
    try {
      window.gtag('consent', 'update', {
        analytics_storage: analyticsGranted ? 'granted' : 'denied',
        ad_storage: adsGranted ? 'granted' : 'denied',
        ad_user_data: adsGranted ? 'granted' : 'denied',
        ad_personalization: adsGranted ? 'granted' : 'denied',
      });
    } catch (err) {
      console.warn('[Analytics] Consent update failed:', err);
    }
  }
}

/**
 * Links or clears the authenticated user's non-PII Firebase UID in GA4 for cross-device reporting.
 */
export function setAnalyticsUser(
  uid: string | null,
  metadata?: { authProvider?: string; badgeCount?: number }
): void {
  initializeAnalytics();
  if (!activeMeasurementId || !window.gtag) return;

  try {
    window.gtag('set', { user_id: uid || null });
    window.gtag('set', 'user_properties', {
      is_logged_in: uid ? 'true' : 'false',
      ...(metadata?.authProvider ? { auth_provider: metadata.authProvider } : {}),
      ...(typeof metadata?.badgeCount === 'number' ? { user_badge_count: metadata.badgeCount } : {}),
    });
  } catch (err) {
    console.warn('[Analytics] Failed to set user identity:', err);
  }
}

/**
 * Immediately syncs location updates (e.g. when user grants/denies GPS permission on SpeedTest or elsewhere).
 */
export function syncLocationToAnalytics(payload: LocationSyncPayload): void {
  initializeAnalytics();
  const hasGpsCoords =
    payload.access === 'granted' && typeof payload.lat === 'number' && typeof payload.lng === 'number';

  try {
    localStorage.setItem('gravity_geo_status', payload.access);
    if (hasGpsCoords && typeof payload.lat === 'number' && typeof payload.lng === 'number') {
      localStorage.setItem(
        'gravity_geo_loc',
        JSON.stringify({
          lat: Number(payload.lat.toFixed(4)),
          lng: Number(payload.lng.toFixed(4)),
          ...(typeof payload.accuracyMeters === 'number' ? { accuracy: Math.round(payload.accuracyMeters) } : {}),
        })
      );
    }
    if (payload.country) localStorage.setItem('gravity_geo_country', payload.country);
    if (payload.state) localStorage.setItem('gravity_geo_state', payload.state);
    if (payload.city) localStorage.setItem('gravity_geo_city', payload.city);
    if (payload.org) localStorage.setItem('gravity_geo_org', payload.org);
  } catch {
    // ignore storage failures
  }

  const dispatchLocationEvent = () => {
    pushUserEnvironmentProperties();
    const loc = getLatestLocationParams();
    trackCustomEvent('location_updated', {
      location_access: payload.access,
      location_source: hasGpsCoords ? 'gps_coarse' : payload.source || 'ip_approx',
      ...(loc.location_locality ? { location_locality: loc.location_locality } : {}),
      ...(typeof loc.coarse_latitude === 'number' ? { coarse_latitude: loc.coarse_latitude } : {}),
      ...(typeof loc.coarse_longitude === 'number' ? { coarse_longitude: loc.coarse_longitude } : {}),
    });
  };

  if (hasGpsCoords && typeof payload.lat === 'number' && typeof payload.lng === 'number') {
    resolveCoarseLocalityFromGps(payload.lat, payload.lng).finally(dispatchLocationEvent);
  } else {
    dispatchLocationEvent();
  }
}

/**
 * Boots Google Analytics 4 gtag.js for a validated Measurement ID (called either immediately from build env or after runtime /api/config/analytics resolves).
 */
function bootstrapGa4ForMeasurementId(measurementId: string): void {
  const cleanId = measurementId.trim().toUpperCase();
  if (!cleanId || !/^G-[A-Z0-9]{4,20}$/i.test(cleanId)) return;
  if (gaBootstrappedForId === cleanId) return;

  activeMeasurementId = cleanId;
  gaBootstrappedForId = cleanId;

  try {
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) {
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments);
      };
    }

    // Configure Google Consent Mode v2 before gtag('config')
    const storedConsent = getStoredConsentState();
    window.gtag('consent', 'default', {
      analytics_storage: storedConsent.analytics ? 'granted' : 'denied',
      ad_storage: storedConsent.advertising ? 'granted' : 'denied',
      ad_user_data: storedConsent.advertising ? 'granted' : 'denied',
      ad_personalization: storedConsent.advertising ? 'granted' : 'denied',
    });

    const scriptSelector = `script[src*="googletagmanager.com/gtag/js?id=${cleanId}"]`;
    if (!document.querySelector(scriptSelector)) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${cleanId}`;
      document.head.appendChild(script);
    }

    const isIframe = typeof window !== 'undefined' && window.self !== window.top;

    window.gtag('js', new Date());

    const configParams: Record<string, any> = {
      send_page_view: false, // Handled cleanly by our SPA router tracker with proper titles & clean paths
      allow_google_signals: true,
      allow_ad_personalization_signals: storedConsent.advertising,
      ...(isIframe ? { cookie_flags: 'SameSite=None;Secure' } : {}),
    };

    window.gtag('config', cleanId, configParams);

    // Push initial device & location user_properties immediately
    pushUserEnvironmentProperties();

    // Track true active-tab engagement & per-page usage time (only attach listeners once)
    if (!sessionTrackingSetup) {
      sessionTrackingSetup = true;
      setupSessionTracking();
    }

    // Flush initial page_view that arrived while waiting for runtime config fetch
    if (pendingInitialPageView) {
      const queued = pendingInitialPageView;
      pendingInitialPageView = null;
      const envParams = getLatestLocationParams();
      const pageLocation = buildNormalizedPageLocation(queued.path);
      const resolvedTitle = queued.title || document.title;
      window.gtag('set', {
        page_path: queued.path,
        page_title: resolvedTitle,
        page_location: pageLocation,
      });
      window.gtag('event', 'page_view', {
        page_path: queued.path,
        page_title: resolvedTitle,
        page_location: pageLocation,
        send_to: cleanId,
        ...envParams,
      });
    }

    // Flush any early events triggered before runtime config resolved
    while (pendingEarlyEvents.length > 0) {
      const evt = pendingEarlyEvents.shift();
      if (evt) {
        window.gtag('event', evt.name, evt.params);
      }
    }

    // Asynchronously enrich high-entropy Client Hints (exact device model), IP location, and already-granted GPS
    enrichDeviceAndLocationAsync();
  } catch (error) {
    console.error('[Analytics] Failed to initialize Google Analytics 4:', error);
  }
}

/**
 * Dynamically initializes GA4 (with Consent Mode v2) and Microsoft Clarity by injecting external scripts.
 * Supports both Vite build-time VITE_GA_MEASUREMENT_ID and runtime AI Studio Secrets via /api/config/analytics.
 */
export function initializeAnalytics(): void {
  if (isInitialized) return;
  isInitialized = true;

  // Compute synchronous baseline device profile immediately so the very first page_view has device/browser/OS data
  const initialDevice = parseDeviceFromUserAgent();
  persistDeviceProfile(initialDevice);

  // 1. Initialize Google Analytics 4 immediately if build-time ID is present
  if (activeMeasurementId && /^G-[A-Z0-9]{4,20}$/i.test(activeMeasurementId)) {
    bootstrapGa4ForMeasurementId(activeMeasurementId);
  } else if (typeof window !== 'undefined' && typeof fetch === 'function') {
    // Load runtime secret from backend (/api/config/analytics) so Render / AI Studio Secrets work without rebuilding
    const base = getApiBaseUrl();
    fetch(`${base}/api/config/analytics`)
      .then(res => (res.ok ? res.json() : null))
      .then(cfg => {
        if (cfg?.gaMeasurementId) {
          bootstrapGa4ForMeasurementId(String(cfg.gaMeasurementId));
        }
        if (cfg?.clarityId && !activeClarityId) {
          activeClarityId = String(cfg.clarityId);
        }
      })
      .catch(() => {
        // Offline or static-only host without backend config route
      });
  }

  // 2. Initialize Microsoft Clarity for Heatmaps, dead clicks, rage clicks, and session replay
  if (activeClarityId) {
    try {
      const clarityScript = document.createElement('script');
      clarityScript.async = true;
      clarityScript.innerHTML = `
        (function(c,l,a,r,i,t,y){
          c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
          t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
          y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
        })(window,document,"clarity","script","${activeClarityId}");
      `;
      document.head.appendChild(clarityScript);
    } catch (error) {
      console.error('[Analytics] Failed to initialize Microsoft Clarity:', error);
    }
  }

  // 3. Register global event interceptors
  try {
    setupGlobalInterceptors();
  } catch (error) {
    console.error('[Analytics] Failed to register global interceptors:', error);
  }
}

/**
 * Retrieves the latest compact location & device parameters stored in localStorage/cache.
 * Kept concise so custom events never exceed GA4's 25-parameter limit.
 */
export function getLatestLocationParams(): Record<string, any> {
  const params: Record<string, any> = {};
  const profile = cachedDeviceProfile || parseDeviceFromUserAgent();

  try {
    const savedGeoStatus = localStorage.getItem('gravity_geo_status') || 'prompt';
    const savedCountry = localStorage.getItem('gravity_geo_country') || '';
    const savedState = localStorage.getItem('gravity_geo_state') || '';
    const savedCity = localStorage.getItem('gravity_geo_city') || '';
    const savedLocality = localStorage.getItem('gravity_geo_locality') || '';

    params.device_type = profile.device_type;
    params.device_brand = localStorage.getItem('gravity_device_brand') || profile.device_brand;
    params.device_model = localStorage.getItem('gravity_device_model') || profile.device_model;
    params.browser_name = localStorage.getItem('gravity_browser_name') || profile.browser_name;
    params.operating_system = localStorage.getItem('gravity_os') || profile.operating_system;

    if (savedCountry) params.approx_country = savedCountry;
    if (savedState) params.approx_state = savedState;
    if (savedCity) params.approx_city = savedCity;
    if (savedLocality) params.location_locality = savedLocality;

    if (savedGeoStatus === 'granted') {
      const geoLocStr = localStorage.getItem('gravity_geo_loc');
      if (geoLocStr) {
        const savedGeoLoc = JSON.parse(geoLocStr);
        params.location_access = 'granted';
        params.location_source = 'gps_coarse';
        if (typeof savedGeoLoc.lat === 'number' && typeof savedGeoLoc.lng === 'number') {
          params.coarse_latitude = roundCoordToCoarseArea(savedGeoLoc.lat);
          params.coarse_longitude = roundCoordToCoarseArea(savedGeoLoc.lng);
        }
      } else {
        params.location_access = 'granted';
        params.location_source = 'ip_approx';
      }
    } else {
      params.location_access = savedGeoStatus;
      params.location_source = 'ip_approx';
      const approxLocStr = localStorage.getItem('gravity_geo_approx_loc');
      if (approxLocStr) {
        const approxLoc = JSON.parse(approxLocStr);
        if (typeof approxLoc.lat === 'number' && typeof approxLoc.lng === 'number') {
          params.coarse_latitude = roundCoordToCoarseArea(approxLoc.lat);
          params.coarse_longitude = roundCoordToCoarseArea(approxLoc.lng);
        }
      }
    }
  } catch (e) {
    console.warn(e);
  }
  return params;
}

/**
 * Accumulates elapsed active visible time since the last checkpoint.
 */
function checkpointActiveTime(): void {
  if (activeSegmentStartMs === null) return;
  const now = Date.now();
  const delta = Math.max(0, now - activeSegmentStartMs);
  currentPageAccumulatedMs += delta;
  totalSessionAccumulatedMs += delta;
  pendingEngagementDeltaMs += delta;
  activeSegmentStartMs = document.visibilityState === 'visible' ? now : null;
}

/**
 * Flushes per-page active usage time to GA4 (on route change, tab hide, or page unload).
 */
function flushCurrentPageUsage(reason: 'route_change' | 'tab_hidden' | 'page_hide'): void {
  if (!currentPagePath || !activeMeasurementId || !window.gtag) return;
  checkpointActiveTime();

  const pageTimeSec = Math.round(currentPageAccumulatedMs / 1000);
  const sessionTimeSec = Math.round(totalSessionAccumulatedMs / 1000);
  const engagementMs = Math.max(100, pendingEngagementDeltaMs);

  // Avoid duplicate zero-delta flushes firing milliseconds apart (e.g. visibilitychange + pagehide)
  const now = Date.now();
  if (reason !== 'route_change' && pendingEngagementDeltaMs < 500 && now - lastFlushedAtMs < 1500) {
    return;
  }

  lastFlushedAtMs = now;
  pendingEngagementDeltaMs = 0;

  try {
    window.gtag('event', 'page_usage', {
      page_path: currentPagePath,
      page_title: currentPageTitle || document.title,
      time_on_page_seconds: pageTimeSec,
      active_session_seconds: sessionTimeSec,
      max_scroll_percent: currentPageMaxScroll,
      exit_reason: reason,
      engagement_time_msec: engagementMs,
      transport_type: reason === 'route_change' ? undefined : 'beacon',
    });
  } catch (err) {
    console.warn('[Analytics] Failed to flush page_usage:', err);
  }
}

/**
 * Builds a clean canonical URL for HashRouter routes so GA4 does not collapse `/#/gpa` into `/`.
 */
function buildNormalizedPageLocation(path: string): string {
  if (typeof window === 'undefined') return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${window.location.origin}${cleanPath}`;
}

/**
 * Tracks a page view event, flushes active usage time for the previous page,
 * updates document title, and resets scroll depth tracking.
 */
export function trackPageView(path: string, title?: string): void {
  initializeAnalytics();

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const resolvedTitle = title || document.title;

  // Flush exact active usage time spent on the previous page before switching
  if (currentPagePath && currentPagePath !== normalizedPath) {
    flushCurrentPageUsage('route_change');
  }

  // Update browser tab title if a clean route title was supplied
  if (title && typeof document !== 'undefined') {
    document.title = title;
  }

  // Reset per-page timers and scroll tracking
  currentPagePath = normalizedPath;
  currentPageTitle = resolvedTitle;
  currentPageAccumulatedMs = 0;
  currentPageMaxScroll = 0;
  recordedScrollDepths.clear();
  activeSegmentStartMs = document.visibilityState === 'visible' ? Date.now() : null;

  if (activeMeasurementId && window.gtag) {
    try {
      const envParams = getLatestLocationParams();
      const pageLocation = buildNormalizedPageLocation(normalizedPath);

      window.gtag('set', {
        page_path: normalizedPath,
        page_title: resolvedTitle,
        page_location: pageLocation,
      });

      window.gtag('event', 'page_view', {
        page_path: normalizedPath,
        page_title: resolvedTitle,
        page_location: pageLocation,
        send_to: activeMeasurementId,
        ...envParams,
      });
    } catch (err) {
      console.warn('[Analytics] Failed to log page_view event:', err);
    }
  } else {
    // Queue latest page view in case /api/config/analytics is still resolving at startup
    pendingInitialPageView = { path: normalizedPath, title: resolvedTitle };
  }
}

/**
 * Tracks a custom event in GA4 (strictly keeping parameter count lean for GA4's 25-param limit).
 */
export function trackCustomEvent(eventName: string, params: Record<string, any> = {}): void {
  initializeAnalytics();

  const envParams = getLatestLocationParams();

  // Attach concise core context; full device/OS/location details are already stored in GA4 user_properties
  const augmentedParams: Record<string, any> = {
    page_path: currentPagePath || window.location.pathname,
    device_brand: envParams.device_brand,
    device_model: envParams.device_model,
    browser_name: envParams.browser_name,
    location_source: envParams.location_source,
    ...(envParams.approx_city ? { approx_city: envParams.approx_city } : {}),
    ...params,
  };

  if (activeMeasurementId && window.gtag) {
    try {
      window.gtag('event', eventName, augmentedParams);
    } catch (error) {
      console.error(`[Analytics] Error logging custom event "${eventName}":`, error);
    }
  } else if (pendingEarlyEvents.length < 25) {
    pendingEarlyEvents.push({ name: eventName, params: augmentedParams });
  }
}

/**
 * Sets custom user properties in GA4.
 */
export function trackUserProperties(properties: Record<string, any>): void {
  initializeAnalytics();

  if (activeMeasurementId && window.gtag) {
    try {
      window.gtag('set', 'user_properties', properties);
    } catch (error) {
      console.error('[Analytics] Error setting user properties:', error);
    }
  }
}

/**
 * Sets up global click, scroll, error, and performance tracking interceptors.
 */
function setupGlobalInterceptors(): void {
  // 1. Unhandled Errors and Promises
  window.addEventListener('error', (event) => {
    trackError('JavaScript Error', event.message, false, `${event.filename}:${event.lineno}`);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error ? reason.stack : undefined;
    trackError('Unhandled Rejection', message, false, stack);
  });

  // 2. Performance and Web Vitals
  if ('performance' in window && 'getEntriesByType' in window.performance) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        const paintEntries = window.performance.getEntriesByType('paint');
        paintEntries.forEach((entry) => {
          trackPerformanceMetric(entry.name, Math.round(entry.startTime), 'Good');
        });

        const navEntries = window.performance.getEntriesByType('navigation');
        if (navEntries.length > 0) {
          const nav = navEntries[0] as PerformanceNavigationTiming;
          if (nav.loadEventEnd > 0) {
            trackPerformanceMetric('page_load_time', Math.round(nav.loadEventEnd - nav.startTime));
          }
          if (nav.domContentLoadedEventEnd > 0) {
            trackPerformanceMetric('dom_content_loaded', Math.round(nav.domContentLoadedEventEnd - nav.startTime));
          }
        }
      }, 1000);
    });
  }

  // 3. Scroll Depth Tracking
  const handleScroll = () => {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) return;
    const scrollPercent = Math.min(100, Math.round((window.scrollY / docHeight) * 100));
    if (scrollPercent > currentPageMaxScroll) {
      currentPageMaxScroll = scrollPercent;
    }
    const thresholds = [25, 50, 75, 90, 100];

    for (const threshold of thresholds) {
      if (scrollPercent >= threshold && !recordedScrollDepths.has(threshold)) {
        recordedScrollDepths.add(threshold);
        trackCustomEvent('scroll', {
          percent_scrolled: threshold,
          page_path: currentPagePath || window.location.pathname,
        });
      }
    }
  };

  let scrollTimeout: ReturnType<typeof setTimeout> | null = null;
  window.addEventListener('scroll', () => {
    if (scrollTimeout) return;
    scrollTimeout = setTimeout(() => {
      handleScroll();
      scrollTimeout = null;
    }, 500);
  }, { passive: true });

  // 4. Click, Outbound Link, File Download, & CTA Click interceptor
  window.addEventListener('click', (event) => {
    try {
      let target = event.target as HTMLElement | null;
      while (target && target !== document.body) {
        if (target.tagName === 'A') {
          const anchor = target as HTMLAnchorElement;
          const href = anchor.getAttribute('href') || '';
          const text = anchor.innerText?.trim() || anchor.getAttribute('aria-label') || '';

          const fileExtensions = /\.(zip|pdf|docx|doc|xlsx|xls|csv|epub|mp4|mp3)$/i;
          if (fileExtensions.test(href)) {
            trackCustomEvent('file_download', {
              file_name: href.split('/').pop() || 'unknown',
              file_extension: href.match(fileExtensions)?.[1]?.toLowerCase() || 'unknown',
              url: href,
              link_text: text,
            });
            return;
          }

          if (href.startsWith('http') && !href.includes(window.location.hostname)) {
            trackCustomEvent('outbound_link_click', {
              target_url: href,
              link_text: text,
            });
            return;
          }

          const isCta =
            anchor.classList.contains('bg-gradient-to-r') ||
            anchor.classList.contains('bg-blue-600') ||
            /launch|start|explore|get\s*started/i.test(text);
          if (isCta) {
            trackCustomEvent('cta_click', {
              cta_name: text || 'CTA Link',
              target_url: href,
            });
          }
          break;
        } else if (target.tagName === 'BUTTON') {
          const button = target as HTMLButtonElement;
          const text = button.innerText?.trim() || button.getAttribute('aria-label') || '';
          const isCta =
            button.classList.contains('bg-blue-600') ||
            button.classList.contains('bg-gradient-to-r') ||
            /launch|start|explore|submit|calculate|guess|retry/i.test(text);
          if (isCta) {
            trackCustomEvent('cta_click', {
              cta_name: text || 'CTA Button',
              button_type: button.type || 'button',
            });
          }
          break;
        }
        target = target.parentElement;
      }
    } catch (e) {
      console.warn('[Analytics] Dynamic click tracking error:', e);
    }
  }, true);
}

/**
 * Tracks true active-tab engagement (pauses when tab is hidden, flushes reliably via beacon on tab hide/close).
 */
function setupSessionTracking(): void {
  activeSegmentStartMs = document.visibilityState === 'visible' ? Date.now() : null;

  // Periodic active engagement heartbeat every 30s while user is actively viewing the app
  setInterval(() => {
    if (document.visibilityState === 'visible' && currentPagePath) {
      checkpointActiveTime();
      if (pendingEngagementDeltaMs >= 1000 && activeMeasurementId && window.gtag) {
        const deltaMs = pendingEngagementDeltaMs;
        pendingEngagementDeltaMs = 0;
        window.gtag('event', 'app_usage_heartbeat', {
          page_path: currentPagePath,
          page_title: currentPageTitle || document.title,
          time_on_page_seconds: Math.round(currentPageAccumulatedMs / 1000),
          active_session_seconds: Math.round(totalSessionAccumulatedMs / 1000),
          engagement_time_msec: deltaMs,
        });
      }
    }
  }, 30000);

  // Pause timer & flush page usage via beacon when user switches tabs or minimizes app (reliable on mobile!)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushCurrentPageUsage('tab_hidden');
      activeSegmentStartMs = null;
    } else if (document.visibilityState === 'visible') {
      activeSegmentStartMs = Date.now();
    }
  });

  // Final reliable flush on tab/browser close (pagehide works on iOS Safari & mobile Chrome where beforeunload fails)
  window.addEventListener('pagehide', () => {
    flushCurrentPageUsage('page_hide');
  });
}

/**
 * Tracks an application error (React crash, network failure, database failure).
 */
export function trackError(type: string, message: string, fatal: boolean = false, stack?: string): void {
  trackCustomEvent('exception', {
    exception_type: type,
    description: message.slice(0, 150),
    fatal,
    stack_trace: (stack || 'N/A').slice(0, 150),
  });
}

/**
 * Tracks a web performance metric.
 */
export function trackPerformanceMetric(name: string, value: number, rating?: string): void {
  trackCustomEvent('performance_metric', {
    metric_name: name,
    metric_value: value,
    metric_rating: rating || (value < 1000 ? 'Good' : value < 3000 ? 'Needs Improvement' : 'Poor'),
  });
}

/**
 * Tracks user interaction with UI navigation links or actions.
 */
export function trackNavigation(element: string, type: 'navbar' | 'footer' | 'cta' | 'link', targetUrl: string): void {
  trackCustomEvent('navigation_click', {
    clicked_element: element,
    interaction_type: type,
    target_url: targetUrl,
  });
}

// --- Concrete Predefined Analytics Trackers ---

/**
 * Tracks Authentication Events (uses non-PII email_domain instead of raw email to stay compliant with GA4 ToS).
 */
export const trackAuth = {
  login: (method: string, email?: string) => {
    trackCustomEvent('login', { method, email_domain: extractEmailDomain(email) });
  },
  signUp: (method: string, email?: string) => {
    trackCustomEvent('sign_up', { method, email_domain: extractEmailDomain(email) });
  },
  logout: () => {
    trackCustomEvent('logout');
  },
  failedLogin: (email: string, error: string) => {
    trackCustomEvent('failed_login', { email_domain: extractEmailDomain(email), error_message: error.slice(0, 100) });
  },
  passwordReset: (email: string) => {
    trackCustomEvent('password_reset_requested', { email_domain: extractEmailDomain(email) });
  },
  emailVerificationSent: (email: string) => {
    trackCustomEvent('email_verification_sent', { email_domain: extractEmailDomain(email) });
  },
  accountDeleted: (method: string, email?: string) => {
    trackCustomEvent('account_deleted', { method, email_domain: extractEmailDomain(email) });
  },
};

/**
 * Tracks Challenge Events (streaks, started, completed, failed).
 */
export const trackChallenge = {
  start: (challengeId: string, title: string, category: string) => {
    trackCustomEvent('challenge_started', { challenge_id: challengeId, challenge_title: title, category });
  },
  complete: (challengeId: string, title: string, category: string, streakCount: number, rewardCoins?: number, rewardXp?: number) => {
    trackCustomEvent('challenge_completed', {
      challenge_id: challengeId,
      challenge_title: title,
      category,
      streak_count: streakCount,
      reward_coins: rewardCoins,
      reward_xp: rewardXp,
      completion_percentage: 100,
    });
  },
  failed: (challengeId: string, title: string, category: string) => {
    trackCustomEvent('challenge_failed', { challenge_id: challengeId, challenge_title: title, category });
  },
  streakUpdate: (streakCount: number) => {
    trackCustomEvent('challenge_streak_updated', { current_streak: streakCount });
  },
};

/**
 * Tracks Badge System Events (earned, viewed).
 */
export const trackBadge = {
  earned: (badgeId: string, badgeName: string, isRare: boolean = false) => {
    trackCustomEvent('badge_earned', { badge_id: badgeId, badge_name: badgeName, is_rare: isRare });
  },
  viewed: (badgeId: string, badgeName: string) => {
    trackCustomEvent('badge_viewed', { badge_id: badgeId, badge_name: badgeName });
  },
};

/**
 * Tracks User Progress System (XP, level up, coins change).
 */
export const trackUserStats = {
  levelUp: (newLevel: number) => {
    trackCustomEvent('level_up', { new_level: newLevel });
  },
  xpEarned: (amount: number, currentXp: number, reason: string) => {
    trackCustomEvent('xp_earned', { amount, current_xp: currentXp, reason });
  },
  coinsUpdated: (amount: number, currentCoins: number, reason: string) => {
    trackCustomEvent('coins_updated', { amount, current_coins: currentCoins, reason });
  },
};

/**
 * Tracks AI features (Gemini messaging, responses, etc.).
 */
export const trackAIFeature = {
  messageSent: (messageLength: number, featuresUsed: string[]) => {
    trackCustomEvent('ai_message_sent', { message_length: messageLength, features_used: featuresUsed.join(',') });
  },
  responseGenerated: (durationMs: number, responseLength: number, errorOccurred: boolean = false) => {
    trackCustomEvent('ai_response_generated', {
      duration_ms: durationMs,
      response_length: responseLength,
      error_occurred: errorOccurred,
    });
  },
  aiWindowOpened: () => {
    trackCustomEvent('ai_opened');
  },
  aiWindowClosed: () => {
    trackCustomEvent('ai_closed');
  },
};

/**
 * Tracks Games played (started, finished, score updates).
 */
export const trackGames = {
  opened: (gameId: string, gameName: string) => {
    trackCustomEvent('game_opened', { game_id: gameId, game_name: gameName });
  },
  start: (gameId: string, gameName: string) => {
    trackCustomEvent('game_started', { game_id: gameId, game_name: gameName });
  },
  complete: (gameId: string, gameName: string, score: number, highScoreUpdated: boolean, timeSpentSeconds: number) => {
    trackCustomEvent('game_completed', {
      game_id: gameId,
      game_name: gameName,
      score,
      high_score_updated: highScoreUpdated,
      time_spent_seconds: timeSpentSeconds,
    });
  },
  paused: (gameId: string) => {
    trackCustomEvent('game_paused', { game_id: gameId });
  },
  resumed: (gameId: string) => {
    trackCustomEvent('game_resumed', { game_id: gameId });
  },
  retry: (gameId: string, gameName: string) => {
    trackCustomEvent('game_retry', { game_id: gameId, game_name: gameName });
  },
  abandoned: (gameId: string, gameName: string, score: number) => {
    trackCustomEvent('game_abandoned', { game_id: gameId, game_name: gameName, score });
  },
  scoreUpdate: (gameId: string, score: number) => {
    trackCustomEvent('game_score_updated', { game_id: gameId, current_score: score });
  },
};

/**
 * Tracks user learning progress (reading blog/news).
 */
export const trackLearning = {
  articleRead: (articleId: string, title: string, category: string, readDurationSeconds?: number) => {
    trackCustomEvent('article_read', {
      article_id: articleId,
      title,
      category,
      read_duration_seconds: readDurationSeconds,
    });
  },
  articleCompleted: (articleId: string, title: string, category: string, readDurationSeconds: number) => {
    trackCustomEvent('article_completed', {
      article_id: articleId,
      title,
      category,
      read_duration_seconds: readDurationSeconds,
    });
  },
  scrollDepth: (articleId: string, title: string, depthPercent: number) => {
    trackCustomEvent('article_scroll_depth', {
      article_id: articleId,
      title,
      depth_percent: depthPercent,
    });
  },
  progressUpdate: (step: string, percentComplete: number) => {
    trackCustomEvent('learning_progress', { step, percent_complete: percentComplete });
  },
};

/**
 * Tracks Contact Page Events.
 */
export const trackContact = {
  pageOpened: () => {
    trackCustomEvent('contact_page_opened');
  },
  formStarted: () => {
    trackCustomEvent('contact_form_started');
  },
  formSubmitted: (status: 'success' | 'failed', emailSent: boolean, durationMs: number, hasSubject: boolean, length: number, errorMsg?: string) => {
    trackCustomEvent('contact_form_submitted', {
      status,
      email_sent: emailSent,
      duration_ms: durationMs,
      has_subject: hasSubject,
      message_length: length,
      error_message: errorMsg,
    });
  },
};

/**
 * Tracks Web Performance and Network Latencies.
 */
export const trackPerformance = {
  apiCall: (endpoint: string, durationMs: number, status: number) => {
    trackCustomEvent('api_performance', {
      endpoint,
      duration_ms: durationMs,
      status_code: status,
    });
  },
  slowPageDetected: (path: string, loadTimeMs: number) => {
    trackCustomEvent('slow_page', {
      page_path: path,
      load_time_ms: loadTimeMs,
    });
  },
};

/**
 * Tracks site search.
 */
export const trackSearch = (query: string, resultCount: number, isEmpty: boolean = false) => {
  trackCustomEvent('search', {
    search_term: query,
    results_count: resultCount,
    is_empty: isEmpty || resultCount === 0,
  });
};

/**
 * Tracks custom CTA or action button clicks.
 */
export const trackButtonClick = (buttonName: string, buttonType: 'cta' | 'download' | 'external' | 'general', targetUrl?: string) => {
  trackCustomEvent('button_click', {
    button_name: buttonName,
    button_type: buttonType,
    target_url: targetUrl,
  });
};

/**
 * Tracks profile actions, settings, feedback, system notifications.
 */
export const trackUserActions = {
  profileUpdate: (fieldsUpdated: string[]) => {
    trackCustomEvent('profile_updated', { fields_updated: fieldsUpdated.join(',') });
  },
  settingChanged: (settingKey: string, newValue: string | boolean) => {
    trackCustomEvent('setting_changed', { setting: settingKey, value: newValue });
  },
  feedbackSubmitted: (category: string, sentiment: string) => {
    trackCustomEvent('feedback_submitted', { category, sentiment });
  },
  notificationClicked: (notificationId: string, title: string) => {
    trackCustomEvent('notification_clicked', { notification_id: notificationId, notification_title: title });
  },
  socialInteraction: (action: string, targetId: string) => {
    trackCustomEvent('social_interaction', { action, target_id: targetId });
  },
};

/**
 * Tracks SRM Events & Opportunities interaction.
 */
export const trackEvents = {
  viewList: (count: number, filters?: Record<string, any>) => {
    trackCustomEvent('events_list_viewed', { events_count: count, ...filters });
  },
  clickRegistration: (eventId: string | undefined, title: string, url: string, category: string) => {
    trackCustomEvent('event_registration_clicked', {
      event_id: eventId || 'unknown',
      event_title: title,
      registration_url: url,
      category,
    });
  },
  clickOfficialSource: (eventId: string | undefined, title: string, url: string) => {
    trackCustomEvent('event_source_clicked', {
      event_id: eventId || 'unknown',
      event_title: title,
      source_url: url,
    });
  },
  filterChanged: (filterType: string, filterValue: string) => {
    trackCustomEvent('event_filter_changed', { filter_type: filterType, filter_value: filterValue });
  },
  search: (query: string, resultsCount: number) => {
    trackCustomEvent('event_searched', { search_query: query, results_count: resultsCount });
  },
};

/**
 * Tracks GPA & CGPA Calculator operations.
 */
export const trackGpa = {
  courseAdded: (courseName: string, credits: number, gradePoints: number) => {
    trackCustomEvent('gpa_course_added', { course_name: courseName, credits, grade_points: gradePoints });
  },
  courseRemoved: (courseId: string) => {
    trackCustomEvent('gpa_course_removed', { course_id: courseId });
  },
  semAdded: (semName: string, sgpa: number, credits: number) => {
    trackCustomEvent('gpa_sem_added', { semester_name: semName, sgpa, credits });
  },
  scaleChanged: (newScale: number) => {
    trackCustomEvent('gpa_scale_changed', { new_scale: newScale });
  },
  recordSaved: (type: 'sgpa' | 'cgpa', score: number, credits: number) => {
    trackCustomEvent('gpa_record_saved', { calculation_type: type, score, credits });
  },
  recordDeleted: (recordId: string) => {
    trackCustomEvent('gpa_record_deleted', { record_id: recordId });
  },
};

/**
 * Tracks Admin Dashboard actions.
 */
export const trackAdmin = {
  contentPublished: (category: string, title: string, author: string) => {
    trackCustomEvent('admin_content_published', { category, title, author });
  },
  contentEdited: (id: string, category: string, title: string) => {
    trackCustomEvent('admin_content_edited', { content_id: id, category, title });
  },
  contentDeleted: (id: string, category: string) => {
    trackCustomEvent('admin_content_deleted', { content_id: id, category });
  },
  aiPipelineRun: (category: string, prompt: string) => {
    trackCustomEvent('admin_ai_pipeline_run', { category, prompt_length: prompt.length });
  },
  eventSyncRun: () => {
    trackCustomEvent('admin_event_sync_triggered');
  },
};

/**
 * Tracks user Privacy & Cookie Consent.
 */
export const trackConsent = {
  cookieChoice: (choice: 'accepted' | 'declined' | 'customized') => {
    trackCustomEvent('privacy_cookie_consent', { choice });
  },
  locationChoice: (status: 'granted' | 'declined' | 'customized') => {
    trackCustomEvent('privacy_location_consent', { status });
  },
};

/**
 * Tracks Content / Blog grid card interactions.
 */
export const trackContentGrid = {
  cardClicked: (category: string, id: string, title: string) => {
    trackCustomEvent('content_card_clicked', { category, content_id: id, title });
  },
};
