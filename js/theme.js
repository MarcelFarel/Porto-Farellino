/**
 * Theme Controller — Modern CSS `color-scheme` + `light-dark()`
 * Follows Modern Web Guidance two-state override pattern:
 *   - No stored value => follows OS preference (`light dark`)
 *   - Stored `"light"` or `"dark"` => explicit user override
 *   - Toggling back to match current OS removes stored value
 */

const STORAGE_KEY = 'color-scheme';
const mediaDark = window.matchMedia('(prefers-color-scheme: dark)');
const metaTag = document.querySelector('meta[name="color-scheme"]');

function readStoredScheme() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function writeStoredScheme(value) {
  try {
    if (value === null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, value);
    }
  } catch {
    // Storage blocked: still apply to current page via <meta>
  }
}

export function getResolvedTheme() {
  const stored = readStoredScheme();
  if (stored) return stored;
  return mediaDark.matches ? 'dark' : 'light';
}

function applySchemeToMeta(storedOrNull) {
  const scheme = storedOrNull ?? 'light dark';
  if (metaTag) {
    metaTag.content = scheme;
  }
  document.documentElement.style.colorScheme = scheme;
  const resolved = getResolvedTheme();
  window.dispatchEvent(new CustomEvent('theme-change', { detail: { theme: resolved } }));
}

export function toggleTheme() {
  const currentRendered = getResolvedTheme();
  const target = currentRendered === 'dark' ? 'light' : 'dark';
  const systemPreference = mediaDark.matches ? 'dark' : 'light';

  if (target === systemPreference) {
    writeStoredScheme(null);
    applySchemeToMeta(null);
  } else {
    writeStoredScheme(target);
    applySchemeToMeta(target);
  }
}

export function initTheme() {
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', toggleTheme);
  }

  // Sync changes across tabs
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      applySchemeToMeta(readStoredScheme());
    }
  });

  // React to live OS scheme switches (never delete stored overrides)
  mediaDark.addEventListener('change', () => {
    const resolved = getResolvedTheme();
    window.dispatchEvent(new CustomEvent('theme-change', { detail: { theme: resolved } }));
  });

  // Broadcast initial state for WebGL consumers
  applySchemeToMeta(readStoredScheme());
}
