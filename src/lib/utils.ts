import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | number | Date | null | undefined) {
  if (!date) {
    return new Date().toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }
  const d = new Date(date);
  if (isNaN(d.getTime())) {
    return 'Recently';
  }
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export function getApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl && envUrl.trim() !== "") {
    let url = envUrl.trim().replace(/^["']|["']$/g, '').trim();
    if (!url) return '';
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    url = url.replace(/\/+$/, '');
    if (url.endsWith('/api')) {
      url = url.slice(0, -4).replace(/\/+$/, '');
    }
    return url;
  }

  // Fallback to same-origin when frontend and backend are served together (AI Studio / local dev).
  return '';
}

export function getAssetPath(path: string): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const combined = `${baseUrl}${path}`;
  return combined.replace(/\/+/g, '/');
}
