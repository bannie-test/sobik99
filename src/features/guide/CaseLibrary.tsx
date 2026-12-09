import { Fragment, useEffect, useMemo, useState } from 'react';
import { t } from '../../cube-tools/utils/i18n.js';
import { usePlayCase } from './AlgorithmPlayer';
import { IntuitiveF2L } from './IntuitiveF2L';
import { cases } from '../../data/algorithms';
import type { CasePhase } from '../../data/types';
import { ExternalLink } from '../../shared/ui/ExternalLink';
import { useStore } from '../../shared/store/createStore';
import { useToast } from '../../shared/ui/Toast';
import { CaseCard, type ImageStyle } from './CaseCard';
import { solutionInfo, sortBySolution } from './solutionFamilies';
import { CrossWorkshop } from './CrossWorkshop';
import { CASES_PER_PAGE, filterCases, groupsOf, paginate, type LearnedFilter } from './filterCases';
import { read, write } from '../../shared/lib/storage';
import { learnedStore, toggleLearned } from './learnedStore';

type Phase = 'cross' | CasePhase;
type Layout = 'grid' | 'list';

const PAGINATE_KEY = 'sobik_case_paginate';
const LAYOUT_KEY = 'sobik_case_layout';
const GUIDE3D_KEY = 'sobik_case_guide3d';
const IMAGE_KEY = 'sobik_case_image';
const GROUP_BY_KEY = 'sobik_case_group_by';
const SETTINGS_OPEN_KEY = 'sobik_case_settings_open';
type GroupBy = 'shape' | 'solution';

/** Giá trị lưu trong localStorage, tự ghi lại khi đổi. */
function usePersisted<T>(key: string, fallback: T, valid: (v: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => read(key, fallback, valid));
  return [value, (next: T) => { setValue(next); write(key, next); }] as const;
}

function Segmented<T extends string | boolean>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {options.map(([option, text]) => (
          <button key={String(option)} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const PHASES: [Phase, string][] = [
  ['cross', 'Cross'],
  ['f2l', 'F2L · 41'],
  ['oll', 'OLL · 57'],
  ['pll', 'PLL · 21'],
];

/** Thư viện CFOP 3×3: tab giai đoạn, tìm kiếm, lọc nhóm, đánh dấu đã học, phân trang 12 case. */
export function CaseLibrary({ query, compact }: { query: URLSearchParams; compact: boolean }) {
  const target = cases.find((item) => item.id === query.get('case'));
  const requestedPhase = PHASES.find(([id]) => id === query.get('phase'))?.[0];
  const playCase = usePlayCase();
  const toast = useToast();
  const learned = useStore(learnedStore);
  const [phase, setPhase] = useState<Phase>(target?.type ?? requestedPhase ?? 'f2l');
  const [term, setTerm] = useState('');
  const [group, setGroup] = useState('');
  const [status, setStatus] = useState<LearnedFilter>('all');
  const [paginated, setPaginated] = usePersisted(PAGINATE_KEY, true, (v) => typeof v === 'boolean');
  const [layout, setLayout] = usePersisted<Layout>(LAYOUT_KEY, 'grid', (v) => v === 'grid' || v === 'list');
  const [guide3d, setGuide3d] = usePersisted(GUIDE3D_KEY, true, (v) => typeof v === 'boolean');
  const [imageStyle, setImageStyle] = usePersisted<ImageStyle>(IMAGE_KEY, 'flat', (v) => v === 'flat' || v === 'cube');
  const [groupBy, setGroupBy] = usePersisted<GroupBy>(GROUP_BY_KEY, 'shape', (v) => v === 'shape' || v === 'solution');
  const [settingsOpen, setSettingsOpen] = usePersisted(SETTINGS_OPEN_KEY, false, (v) => typeof v === 'boolean');
  const [jump, setJump] = useState<string | null>(null);
  const [view, setView] = useState<'algorithms' | 'intuitive'>('algorithms');
  const [requestedPage, setPage] = useState(() => target ? Math.floor(cases.filter((item) => item.type === target.type).indexOf(target) / CASES_PER_PAGE) : 0);
  const intuitive = phase === 'f2l' && view === 'intuitive';

  useEffect(() => {
    if (!target) return;
    const card = document.getElementById(`case-${target.id}`);
    card?.classList.add('focused');
    const frame = requestAnimationFrame(() => card?.scrollIntoView?.({ block: 'center' }));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const choosePhase = (next: Phase) => {
    setPhase(next);
    setView('algorithms');
    setPage(0);
    setGroup('');
    setTerm('');
  };
  const onFilter =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(0);
    };
  const onToggleLearned = (id: string) => {
    if (!toggleLearned(id)) toast(t('Không lưu được tiến độ vào trình duyệt.', 'Could not save your progress.'));
  };

  const isCross = phase === 'cross';
  const info = useMemo(() => solutionInfo(cases), []);
  const bySolution = groupBy === 'solution';
  const groups = useMemo(() => {
    if (isCross) return [];
    if (!bySolution) return groupsOf(cases, phase);
    const families = new Map<string, { label: string; order: number }>();
    for (const c of cases) if (c.type === phase) families.set(info.get(c.id)!.family.id, info.get(c.id)!.family);
    return [...families].sort((a, b) => a[1].order - b[1].order).map(([value, { label }]) => ({ value, label }));
  }, [isCross, bySolution, phase, info]);
  const filtered = useMemo(() => {
    if (isCross) return [];
    const list = filterCases(cases, learned, { phase, term, group: bySolution ? '' : group, status });
    if (!bySolution) return list;
    return sortBySolution(list.filter((c) => !group || info.get(c.id)!.family.id === group), info);
  }, [isCross, bySolution, phase, term, group, status, learned, info]);
  const familyCount = useMemo(() => {
    const count = new Map<string, number>();
    for (const c of filtered) count.set(info.get(c.id)!.family.id, (count.get(info.get(c.id)!.family.id) ?? 0) + 1);
    return count;
  }, [filtered, info]);
  const { total, page, items } = paginated ? paginate(filtered, requestedPage) : { total: 1, page: 0, items: filtered };

  // Nhảy tới case liên quan: mở lại bộ lọc nếu cần, sang đúng trang rồi cuộn tới thẻ.
  const jumpTo = (id: string) => {
    if (!filtered.some((c) => c.id === id)) {
      setTerm('');
      setGroup('');
      setStatus('all');
    }
    setJump(id);
  };
  useEffect(() => {
    if (!jump) return;
    const index = filtered.findIndex((c) => c.id === jump);
    if (index < 0) return;
    const wanted = paginated ? Math.floor(index / CASES_PER_PAGE) : 0;
    if (wanted !== page) {
      setPage(wanted);
      return;
    }
    const card = document.getElementById(`case-${jump}`);
    document.querySelectorAll('.algorithm-card.focused').forEach((el) => el.classList.remove('focused'));
    card?.classList.add('focused');
    card?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    setJump(null);
  }, [jump, filtered, page, paginated]);
  const learnedInPhase = cases.filter((c) => c.type === phase && learned.includes(c.id)).length;

  return (
    <section className="algorithm-library">
      <div className="section-heading">
        <div>
          <small>{t('CFOP / THƯ VIỆN THẾ GIẢI', 'CFOP ALGORITHM LIBRARY')}</small>
          <h2>{t('Nhìn thế. Chọn cách.', 'Recognize the case. Choose an algorithm.')}</h2>
        </div>
        <span className="chip">119 CASE</span>
      </div>
      <div className="phase-tabs" role="group" aria-label={t('Giai đoạn CFOP', 'CFOP stages')}>
        {PHASES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={id === phase} onClick={() => choosePhase(id)}>
            {label}
          </button>
        ))}
      </div>
      {phase === 'f2l' && <div className="f2l-tabs" role="tablist" aria-label="F2L">
        {(['algorithms', 'intuitive'] as const).map((option, index, options) => (
          <button key={option} id={`f2l-${option}-tab`} type="button" role="tab"
            aria-selected={view === option} aria-controls={option === 'intuitive' ? 'f2l-intuitive' : 'case-panel'}
            tabIndex={view === option ? 0 : -1}
            onClick={() => setView(option)} onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
              event.preventDefault();
              const next = options[1 - index]!;
              setView(next);
              document.getElementById(`f2l-${next}-tab`)?.focus();
            }}>
            {option === 'algorithms' ? t('Công thức', 'Algorithms') : t('Tự nghiệm', 'Intuitive')}
          </button>
        ))}
      </div>}
      {phase === 'f2l' && intuitive && <IntuitiveF2L compact={compact} />}
      <div id="case-panel" hidden={intuitive} role={phase === 'f2l' ? 'tabpanel' : undefined}
        aria-labelledby={phase === 'f2l' ? 'f2l-algorithms-tab' : undefined}>
      <div id="case-tools" hidden={isCross}>
        <label>
          {t('Tìm case', 'Find a case')}
          <input
            id="case-search"
            placeholder={t("Sune, OLL 27, nhóm hình…", "Sune, OLL 27, group…")}
            type="search"
            value={term}
            onChange={(e) => onFilter(setTerm)(e.target.value)}
          />
        </label>
        <label>
          {t('Nhóm', 'Group')}
          <select id="case-group" value={group} onChange={(e) => onFilter(setGroup)(e.target.value)}>
            <option value="">{t('Tất cả nhóm', 'All groups')}</option>
            {groups.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Trạng thái', 'Status')}
          <select id="case-status" value={status} onChange={(e) => onFilter(setStatus)(e.target.value as LearnedFilter)}>
            <option value="all">{t('Tất cả', 'All')}</option>
            <option value="learned">{t('Đã học', 'Learned')}</option>
            <option value="unlearned">{t('Chưa học', 'Not learned')}</option>
          </select>
        </label>
      </div>
      {!isCross && <div className="case-settings" data-open={settingsOpen}>
        <button type="button" className="case-settings-toggle" aria-expanded={settingsOpen}
          aria-controls="case-view-options" onClick={() => setSettingsOpen(!settingsOpen)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
          <strong>{t('Tùy chỉnh hiển thị', 'Display settings')}</strong>
          <span className="case-settings-summary">
            {[
              paginated ? t('Phân trang', 'Paged') : t('Không phân trang', 'No paging'),
              layout === 'grid' ? t('Lưới', 'Grid') : t('Danh sách', 'List'),
              groupBy === 'shape' ? t('Theo thế giải', 'By shape') : t('Theo cách giải', 'By solution'),
              guide3d ? t('3D bật', '3D on') : t('3D tắt', '3D off'),
              imageStyle === 'flat' ? t('Mặt phẳng', 'Flat') : t('Khối tĩnh', 'Cube'),
            ].join(' · ')}
          </span>
          <svg className="case-settings-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <div id="case-view-options" className="case-view-options" hidden={!settingsOpen}>
          <Segmented label={t('Phân trang', 'Pagination')} value={paginated}
            options={[[true, t('Có', 'On')], [false, t('Không', 'Off')]]}
            onChange={(v) => { setPaginated(v); setPage(0); }} />
          <Segmented<Layout> label={t('Bố cục', 'Layout')} value={layout}
            options={[['grid', t('Lưới', 'Grid')], ['list', t('Danh sách', 'List')]]} onChange={setLayout} />
          <Segmented<GroupBy> label={t('Nhóm theo', 'Group by')} value={groupBy}
            options={[['shape', t('Thế giải', 'Case shape')], ['solution', t('Cách giải', 'Solution')]]}
            onChange={(v) => { setGroupBy(v); setGroup(''); setPage(0); }} />
          <Segmented label={t('Cube 3D hướng dẫn', '3D guide')} value={guide3d}
            options={[[true, t('Bật', 'On')], [false, t('Tắt', 'Off')]]} onChange={setGuide3d} />
          <Segmented<ImageStyle> label={t('Hình', 'Picture')} value={imageStyle}
            options={[['flat', t('Mặt phẳng', 'Flat')], ['cube', t('Khối tĩnh', 'Static cube')]]} onChange={setImageStyle} />
        </div>
      </div>}
      <p className="case-count" aria-live="polite">
        {isCross
          ? t('Cross là bài toán lập kế hoạch, không phải danh sách công thức cố định.', 'Cross is a planning exercise.')
          : `${filtered.length} case · ${learnedInPhase} ${t('đã đánh dấu học', 'learned')}`}
      </p>
      {isCross ? (
        <CrossWorkshop compact={compact} />
      ) : (
        <div id="case-grid" className={`case-grid${layout === 'list' ? ' is-list' : ''}`}>
          {items.length ? (
            items.map((c, i) => {
              const family = info.get(c.id)!.family;
              const newFamily = bySolution && (i === 0 || info.get(items[i - 1]!.id)!.family.id !== family.id);
              return (
                <Fragment key={c.id}>
                  {newFamily && <h3 className="case-family">
                    {family.label} <span>{familyCount.get(family.id)} case</span>
                  </h3>}
                  <CaseCard item={c} learned={learned.includes(c.id)} onToggleLearned={onToggleLearned}
                    onPlay={(variant) => playCase(filtered, filtered.indexOf(c), variant)}
                    guide3d={guide3d} imageStyle={imageStyle} solution={info.get(c.id)} bySolution={bySolution} onJump={jumpTo} />
                </Fragment>
              );
            })
          ) : (
            <p className="empty-state">{t('Không có case phù hợp. Thử xóa tìm kiếm hoặc thay nhóm.', 'No cases match. Clear the search or change the group.')}</p>
          )}
        </div>
      )}
      <div id="case-pagination">
        {!isCross && paginated && total > 1 && (
          <>
            <button className="button secondary" id="case-prev" disabled={page === 0} onClick={() => setPage(page - 1)}>
              ← Trước
            </button>
            <span>
              {t('Trang', 'Page')} {page + 1} / {total}
            </span>
            <button
              className="button secondary"
              id="case-next"
              disabled={page === total - 1}
              onClick={() => setPage(page + 1)}
            >
              Tiếp →
            </button>
          </>
        )}
      </div>
      {!isCross && <p className="muted">
        {t('Sơ đồ đặt mặt vàng ở trên, mặt trắng ở dưới. Chọn cách giải để đổi sơ đồ. Ở khối tĩnh, mũi tên chỉ các viên bị khuất ở mặt trái/sau.', 'Diagrams show yellow on top and white below. Select a variant to change the diagram. On the static cube, arrows point to hidden stickers on the left/back faces.')}
      </p>}
      {!compact && <ExternalLink className="source-link" href="https://github.com/lukejacksonn/cube">
        {t('Nguồn case từ Cube Coach (MIT) ↗', 'Cases from Cube Coach (MIT) ↗')}
      </ExternalLink>}
      </div>
    </section>
  );
}
