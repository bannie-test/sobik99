import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { language, setLanguage, t } from '../../cube-tools/utils/i18n.js';

const ICON = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const GearIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" {...ICON}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
const CompactIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" {...ICON}>
    <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
  </svg>
);
const GlobeIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" {...ICON}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </svg>
);

/** Nút bánh răng mở menu cài đặt: chế độ thu gọn và ngôn ngữ. */
function SettingsMenu({ compact, onCompactChange }: { compact: boolean; onCompactChange: (value: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      root.current?.querySelector<HTMLButtonElement>('.settings-trigger')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="site-settings" ref={root}>
      <button type="button" className="settings-trigger" aria-expanded={open} aria-controls={menuId}
        onClick={() => setOpen(!open)}>
        <GearIcon />
        <span>{t('Cài đặt', 'Settings')}</span>
      </button>
      <div id={menuId} className="settings-menu" hidden={!open}>
        <label className="site-switch">
          <CompactIcon />
          <span className="settings-label">{t('Thu gọn', 'Compact')}</span>
          <input
            id="compact-mode"
            type="checkbox"
            role="switch"
            checked={compact}
            onChange={(event) => onCompactChange(event.currentTarget.checked)}
          />
          <span className="site-switch-track" aria-hidden="true" />
        </label>
        <label className="site-switch">
          <GlobeIcon />
          <span className="settings-label">English</span>
          <input
            id="site-language"
            type="checkbox"
            role="switch"
            aria-label={t('Dùng tiếng Anh', 'Use English')}
            checked={language === 'en'}
            onChange={(event) => setLanguage(event.currentTarget.checked ? 'en' : 'vi')}
          />
          <span className="site-switch-track" aria-hidden="true" />
        </label>
      </div>
    </div>
  );
}

/** Icon nét 24×24 cho thanh điều hướng dưới trên điện thoại. */
const NAV_ICONS: Record<string, ReactNode> = {
  '/': <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h5v-5.5h3V20h5V9.5" />,
  '/catalog': <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
  '/solve': <><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5 12 12l8-4.5M12 12v9" /><path d="m9 15.5 1.6 1.6L14 13.5" /></>,
  '/guide': <><path d="M2.5 9 12 4.5 21.5 9 12 13.5z" /><path d="M6.5 11v5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-5M21.5 9v5.5" /></>,
  '/workshop': <path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z" />,
  '/simulator': <><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5 12 12l8-4.5M12 12v9" /></>,
  '/timer': <><circle cx="12" cy="13.5" r="7" /><path d="M12 13.5V10M9.5 3h5M12 3v3.5M18 7.5l1.5-1.5" /></>,
};

const NAV_LINKS = [
  ['/', t('Trang chủ', 'Home'), t('Trang chủ', 'Home')],
  ['/catalog', t('Thư viện Rubik', 'Cube Library'), t('Thư viện', 'Library')],
  ['/solve', t('Giải Rubik', 'Solve'), t('Giải', 'Solve')],
  ['/guide', t('Học cách xoay', 'Learn'), t('Học', 'Learn')],
  ['/workshop', t('Xưởng Rubik', 'Workshop'), t('Xưởng', 'Workshop')],
  ['/simulator', t('Rubik 3D', '3D Cube'), '3D'],
  ['/timer', 'Timer', 'Timer'],
] as const;

/** Trang cần màn hình lớn (mô hình 3D, xưởng lắp ráp): ẩn khỏi menu trên điện thoại. */
const DESKTOP_ONLY = new Set<string>(['/workshop', '/simulator']);

export function SiteHeader({ currentPath, compact, onCompactChange }: {
  currentPath: string;
  compact: boolean;
  onCompactChange: (value: boolean) => void;
}) {
  const wordmark = <>SOBIK<span>99</span></>;
  return (
    <header className="site-nav">
      {compact ? <span className="wordmark">{wordmark}</span> : (
        <a className="wordmark" href="#/" aria-label={t('SOBIK99 Trang chủ', 'SOBIK99 home')}>{wordmark}</a>
      )}
      <nav aria-label={t('Điều hướng chính', 'Main navigation')}>
        {compact ? <span className="nav-learn" aria-current="page">{t('Học cách xoay', 'Learn')}</span> :
          NAV_LINKS.map(([path, label, short]) => (
            <a key={path} href={`#${path}`} aria-label={label}
              className={path === '/timer' ? 'nav-timer' : path === '/' ? 'nav-home' : DESKTOP_ONLY.has(path) ? 'nav-desktop-only' : undefined}
              aria-current={currentPath === path || (path === '/catalog' && currentPath.startsWith('/cube/')) ? 'page' : undefined}>
              <span className="nav-icon-wrap" aria-hidden="true">
                <svg className="nav-icon" viewBox="0 0 24 24">{NAV_ICONS[path]}</svg>
              </span>
              <span className="nav-label">{label}</span>
              <span className="nav-short-label" aria-hidden="true">{short}</span>
            </a>
          ))}
      </nav>
      <div className="site-controls">
        <SettingsMenu compact={compact} onCompactChange={onCompactChange} />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <a href="#/" className="wordmark">SOBIK<span>99</span></a>
      <p>{t('Website Rubik phi thương mại. Mọi thương hiệu thuộc chủ sở hữu tương ứng.', 'A noncommercial cube site. Trademarks belong to their respective owners.')}</p>
      <a href="#/sources">{t('Nguồn hình ảnh ↗', 'Photo credits ↗')}</a>
    </footer>
  );
}

export function SkipLink() {
  return (
    <a className="skip-link" href="#main" onClick={(e) => {
      e.preventDefault();
      const main = document.getElementById('main');
      main?.focus();
      main?.scrollIntoView();
    }}>{t('Đến nội dung', 'Skip to content')}</a>
  );
}
