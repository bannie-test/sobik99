import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { cases } from '../src/data/algorithms';
import { puzzleId } from '../src/features/guide/AlgorithmPlayer';
import { filterCases, groupsOf, paginate } from '../src/features/guide/filterCases';
import GuidePage from '../src/features/guide/GuidePage';
import { learnedStore } from '../src/features/guide/learnedStore';
import { renderWithProviders } from './render';

beforeEach(() => learnedStore.set([]));

describe('case filtering', () => {
  it('filters by phase, term, group and learned state', () => {
    const base = { phase: 'oll' as const, term: '', group: '', status: 'all' as const };
    expect(filterCases(cases, [], base)).toHaveLength(57);
    expect(filterCases(cases, [], { ...base, term: 'OLL 27' }).map((c) => c.id)).toContain('oll-27');
    const [first] = groupsOf(cases, 'oll');
    expect(filterCases(cases, [], { ...base, group: first!.value }).every((c) => c.group === first!.value)).toBe(true);
    expect(filterCases(cases, ['oll-1'], { ...base, status: 'unlearned' })).toHaveLength(56);
    expect(filterCases(cases, ['oll-1'], { ...base, status: 'learned' }).map((c) => c.id)).toEqual(['oll-1']);
  });

  it('paginates 12 per page and clamps the page', () => {
    const list = Array.from({ length: 25 }, (_, i) => i);
    expect(paginate(list, 0)).toMatchObject({ total: 3, page: 0 });
    expect(paginate(list, 9)).toMatchObject({ total: 3, page: 2, items: [24] });
    expect(paginate([], 3)).toMatchObject({ total: 0, page: 0, items: [] });
  });

  it('maps puzzle names to cubing.js ids', () => {
    expect(puzzleId('3x3')).toBe('3x3x3');
    expect(puzzleId('Megaminx')).toBe('megaminx');
  });
});

describe('GuidePage', () => {
  it('falls back to 3x3 for unknown or prototype puzzle names', () => {
    renderWithProviders(<GuidePage query={new URLSearchParams('puzzle=constructor')} />);
    expect(screen.getByText('CUBE SCHOOL / 3x3')).toBeInTheDocument();
  });

  it('toggles the puzzle-type menu from the hamburger button', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    const toggle = screen.getByRole('button', { name: 'Loại Rubik' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows practice algorithms for non-3x3 puzzles', () => {
    renderWithProviders(<GuidePage query={new URLSearchParams('puzzle=4x4')} />);
    expect(screen.getByText('OLL parity · một cặp cạnh lật tại UF')).toBeInTheDocument();
    expect(screen.queryByText('119 CASE')).not.toBeInTheDocument();
  });

  it('switches phases, paginates and persists learned cases', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    expect(screen.getByRole('tab', { name: 'Công thức' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'OLL · 57' }));
    expect(screen.getByText('57 case · 0 đã đánh dấu học')).toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 5')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tiếp →' }));
    expect(screen.getByText('Trang 2 / 5')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Đánh dấu đã học oll-13' }));
    expect(screen.getByText('57 case · 1 đã đánh dấu học')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('sobik_learned')!)).toEqual(['oll-13']);

    await user.selectOptions(screen.getByLabelText('Trạng thái'), 'unlearned');
    expect(screen.getByText('56 case · 1 đã đánh dấu học')).toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 5')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Trạng thái'), 'learned');
    expect(screen.getByText('1 case · 1 đã đánh dấu học')).toBeInTheDocument();
  });

  it('turns pagination off, switches to list layout and shows reproduce steps', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    await user.click(screen.getByRole('button', { name: 'OLL · 57' }));
    await user.click(within(screen.getByRole('group', { name: 'Phân trang' })).getByRole('button', { name: 'Không' }));
    expect(screen.queryByText(/Trang 1/)).not.toBeInTheDocument();
    expect(document.querySelectorAll('#case-grid article')).toHaveLength(57);
    expect(localStorage.getItem('sobik_case_paginate')).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Danh sách' }));
    expect(document.getElementById('case-grid')).toHaveClass('is-list');

    const card = document.getElementById('case-oll-27')!;
    const steps = within(card).getByText('Các bước tái hiện').closest('details')!;
    const oll27 = cases.find((c) => c.id === 'oll-27')!;
    expect(steps).toHaveTextContent(oll27.variants[0]!.setup.replace(/^z2 /, ''));
    expect(within(card).queryByRole('button', { name: 'Sao chép' })).not.toBeInTheDocument();
    localStorage.removeItem('sobik_case_paginate');
    localStorage.removeItem('sobik_case_layout');
  });

  it('changes the image and formula when another variant is selected', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    await user.click(screen.getByRole('button', { name: 'PLL · 21' }));
    const pll = cases.find((c) => c.type === 'pll')!;
    const select = screen.getAllByLabelText('Cách giải')[0]!;
    await user.selectOptions(select, '1');
    const card = select.closest('article')!;
    expect(card.querySelector('code')).toHaveTextContent(pll.variants[1]!.alg);
    expect(card.querySelector('img')!.getAttribute('src')).toContain(pll.variants[1]!.image);
  });
});
