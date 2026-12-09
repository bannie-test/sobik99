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
    await user.click(screen.getByRole('button', { name: /Tùy chỉnh hiển thị/ }));
    await user.click(within(screen.getByRole('group', { name: 'Phân trang' })).getByRole('button', { name: 'Không' }));
    expect(screen.queryByText(/Trang 1/)).not.toBeInTheDocument();
    expect(document.querySelectorAll('#case-grid article')).toHaveLength(57);
    expect(localStorage.getItem('sobik_case_paginate')).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Danh sách' }));
    expect(document.getElementById('case-grid')).toHaveClass('is-list');

    const card = document.getElementById('case-oll-27')!;
    const steps = within(card).getByText('Tái hiện').closest('p')!;
    const oll27 = cases.find((c) => c.id === 'oll-27')!;
    expect(steps).toHaveTextContent(`Tái hiện${oll27.variants[0]!.setup.replace(/^z2 /, '')}`);
    expect(within(card).queryByRole('button', { name: 'Sao chép' })).not.toBeInTheDocument();
    localStorage.removeItem('sobik_case_paginate');
    localStorage.removeItem('sobik_case_layout');
    localStorage.removeItem('sobik_case_settings_open');
  });

  it('hides the 3D guide and switches between flat and static cube pictures', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    const card = () => document.getElementById('case-f2l-1')!;
    expect(within(card()).getByRole('button', { name: /Xem cách xoay/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tùy chỉnh hiển thị/ }));
    await user.click(within(screen.getByRole('group', { name: 'Cube 3D hướng dẫn' })).getByRole('button', { name: 'Tắt' }));
    expect(within(card()).queryByRole('button', { name: /Xem cách xoay/ })).not.toBeInTheDocument();
    expect(within(card()).queryByText('Cách nhận diện')).not.toBeInTheDocument();
    expect(within(card()).getByText("U R U' R'")).toBeInTheDocument();
    expect(within(card()).getByText('Tái hiện')).toBeInTheDocument();

    const flat = card().querySelector('img')!.getAttribute('src');
    await user.click(screen.getByRole('button', { name: 'Khối tĩnh' }));
    const cube = card().querySelector('img')!;
    expect(cube.getAttribute('src')).not.toBe(flat);
    expect(cube).toHaveClass('case-cube');
    for (const key of ['sobik_case_guide3d', 'sobik_case_image', 'sobik_case_settings_open']) localStorage.removeItem(key);
  });

  it('keeps the settings bar collapsed by default and offers the picture style with the 3D guide on', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    const toggle = screen.getByRole('button', { name: /Tùy chỉnh hiển thị/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Hình' })).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Khối tĩnh' }));
    const card = document.getElementById('case-f2l-1')!;
    expect(card.querySelector('img')).toHaveClass('case-cube');
    expect(within(card).getByRole('button', { name: /Xem cách xoay/ })).toBeInTheDocument();
    for (const key of ['sobik_case_image', 'sobik_case_settings_open']) localStorage.removeItem(key);
  });

  it('groups cases by solution family and jumps to related cases', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuidePage query={new URLSearchParams()} />);
    await user.click(screen.getByRole('button', { name: 'OLL · 57' }));
    await user.click(screen.getByRole('button', { name: /Tùy chỉnh hiển thị/ }));
    await user.click(screen.getByRole('button', { name: 'Cách giải' }));
    expect(screen.getByRole('heading', { name: /Sune & biến thể/ })).toBeInTheDocument();
    const sune = document.getElementById('case-oll-27')!;
    await user.click(within(sune).getByRole('button', { name: /OLL 26/ }));
    expect(document.getElementById('case-oll-26')).toHaveClass('focused');
    localStorage.removeItem('sobik_case_group_by');
    localStorage.removeItem('sobik_case_settings_open');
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

describe('solution families', () => {
  it('keeps mirror twins in the same family and reports relations', async () => {
    const { solutionInfo } = await import('../src/features/guide/solutionFamilies');
    const info = solutionInfo(cases);
    const family = (id: string) => info.get(id)!.family.id;
    expect(family('oll-26')).toBe(family('oll-27'));
    expect(family('pll-Ja')).toBe(family('pll-Jb'));
    expect(family('f2l-1')).toBe(family('f2l-2'));
    expect(info.get('oll-27')!.related).toContainEqual({ id: 'oll-26', name: 'OLL 26', relations: ['mirror', 'inverse'] });
  });
});
