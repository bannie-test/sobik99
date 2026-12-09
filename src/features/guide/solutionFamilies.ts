import { t } from '../../cube-tools/utils/i18n.js';
import type { AlgorithmCase, CasePhase } from '../../data/types';

/**
 * Nhóm case theo CÁCH GIẢI thay vì theo hình dạng nhận diện:
 *  - "kỹ thuật" của công thức chính (Sune, sledgehammer, lớp giữa M…),
 *  - và quan hệ bổ trợ giữa các case: đối xứng gương, nghịch đảo, đối xứng + nghịch đảo
 *    (bỏ qua AUF và xoay khối ở hai đầu công thức).
 * Hai case đối xứng luôn nằm chung một họ để học cùng nhau.
 */

interface Move {
  face: string;
  amount: 1 | 2 | 3;
}

const parse = (alg: string): Move[] =>
  alg
    .replace(/[()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const match = /^([A-Za-z]+?)(2?)('?)$/.exec(token);
      if (!match) return { face: token, amount: 1 as const };
      return { face: match[1]!, amount: match[2] ? 2 : match[3] ? 3 : 1 };
    });

const format = (moves: Move[]) =>
  moves.map(({ face, amount }) => face + (amount === 2 ? '2' : amount === 3 ? "'" : '')).join(' ');

const flip = ({ face, amount }: Move): Move => ({ face, amount: amount === 2 ? 2 : amount === 1 ? 3 : 1 });
const invert = (moves: Move[]) => [...moves].reverse().map(flip);

/** Gương trái–phải (OLL/PLL): R ↔ L, đảo chiều mọi nước trừ trục x (M, x giữ nguyên). */
const LR: Record<string, string> = { R: 'L', L: 'R', r: 'l', l: 'r' };
const mirrorLR = (moves: Move[]) =>
  moves.map((m) => (LR[m.face] ? flip({ ...m, face: LR[m.face]! }) : m.face === 'M' || m.face === 'x' ? m : flip(m)));

/** Gương qua đường chéo slot FR (F2L): R ↔ F, L ↔ B, đảo chiều. Không hỗ trợ M/S/x/z. */
const DIAGONAL: Record<string, string> = { R: 'F', F: 'R', L: 'B', B: 'L', r: 'f', f: 'r', U: 'U', D: 'D', u: 'u', d: 'd', y: 'y', E: 'E' };
const mirrorDiagonal = (moves: Move[]) =>
  moves.every((m) => DIAGONAL[m.face]) ? moves.map((m) => flip({ ...m, face: DIAGONAL[m.face]! })) : null;

const mirror = (phase: CasePhase, moves: Move[]) => (phase === 'f2l' ? mirrorDiagonal(moves) : mirrorLR(moves));

/** Bỏ AUF (U) và xoay khối y / u / d ở hai đầu. */
function core(moves: Move[]): Move[] {
  const skip = (m: Move) => ['U', 'y', 'u', 'd'].includes(m.face);
  let start = 0;
  let end = moves.length;
  while (start < end && skip(moves[start]!)) start++;
  while (end > start && skip(moves[end - 1]!)) end--;
  return moves.slice(start, end);
}

const contains = (moves: Move[], patterns: string[]) => {
  const text = ` ${format(moves)} `;
  return patterns.some((p) => text.includes(` ${p} `));
};
const uses = (moves: Move[], faces: string[]) => moves.some((m) => faces.includes(m.face));

const SUNE = ["R U R' U R U2 R'", "R U2 R' U' R U' R'", "r U R' U R U2 r'", "r U2 R' U' R U' r'", "R' U' R U' R' U2 R", "R' U2 R U R' U R"];

interface Rule {
  id: string;
  label: () => string;
  test: (moves: Move[]) => boolean;
}

const RULES: Record<CasePhase, Rule[]> = {
  f2l: [
    { id: 'direct', label: () => t('Chèn trực tiếp', 'Direct insert'), test: (m) => m.length <= 4 },
    { id: 'd-move', label: () => t('Đẩy slot bằng D', 'Slot trick with D'), test: (m) => uses(m, ['D']) },
    { id: 'sledge', label: () => t("Kết hợp F (R' F R F')", "With F (R' F R F')"), test: (m) => contains(m, ["R' F R F'", "F R' F' R", "F R F'", "R F R'"]) },
    { id: 'u2', label: () => t('Ghép cặp qua U2', 'Pair up with U2'), test: (m) => contains(m, ["R U2 R'", "R U2 R2", 'R2 U2']) },
    { id: 'pair', label: () => t('Ghép cặp rồi chèn', 'Pair, then insert'), test: (m) => m.length <= 8 },
    { id: 'split', label: () => t('Tách cặp, ghép lại', 'Split and re-pair'), test: () => true },
  ],
  oll: [
    { id: 'sune', label: () => t('Sune & biến thể', 'Sune family'), test: (m) => contains(m, SUNE) },
    { id: 'slice', label: () => t('Lớp giữa M', 'M-slice'), test: (m) => uses(m, ['M']) },
    { id: 'f-sexy', label: () => t("F · R U R' U' · F'", "F · R U R' U' · F'"), test: (m) => ['F', 'f'].includes(m[0]?.face ?? '') && contains(m, ["R U R' U'", "U R U' R'"]) },
    { id: 'sledge', label: () => t("Sledgehammer (R' F R F')", "Sledgehammer (R' F R F')"), test: (m) => contains(m, ["R' F R F'", "F R' F' R"]) },
    { id: 'wide', label: () => t('Nước rộng r / l', 'Wide moves r / l'), test: (m) => uses(m, ['r', 'l']) },
    { id: 'f-wrap', label: () => t("Kẹp F … F'", "F … F' wrap"), test: (m) => contains(m, ['F']) && contains(m, ["F'"]) },
    { id: 'd-move', label: () => t('Dùng D', 'Uses D'), test: (m) => uses(m, ['D']) },
    { id: 'ru', label: () => t('Chỉ xoay R & U', 'R and U only'), test: (m) => m.every((x) => x.face === 'R' || x.face === 'U') },
    { id: 'sexy', label: () => t("Sexy move (R U R' U')", "Sexy move (R U R' U')"), test: (m) => contains(m, ["R U R' U'"]) },
    { id: 'other', label: () => t('Khác', 'Other'), test: () => true },
  ],
  pll: [
    { id: 'slice', label: () => t('Lớp giữa M', 'M-slice'), test: (m) => uses(m, ['M']) },
    { id: 'comm', label: () => t('Giao hoán góc (A, E)', 'Corner commutators (A, E)'), test: (m) => uses(m, ['x', 'z']) || contains(m, ['B2', 'F2']) },
    { id: 'g', label: () => t('Họ G (R2 … D)', 'G family (R2 … D)'), test: (m) => uses(m, ['D', 'u']) && contains(m, ['R2']) && !contains(m, ['D2']) },
    { id: 't', label: () => t("Họ T / J / R (R U R' F')", "T / J / R family (R U R' F')"), test: (m) => contains(m, ["R' F", 'F R']) },
    { id: 'other', label: () => t('Khác', 'Other'), test: () => true },
  ],
};

export type Relation = 'mirror' | 'inverse' | 'mirror-inverse';

export interface SolutionFamily {
  id: string;
  label: string;
  order: number;
}

export interface SolutionInfo {
  family: SolutionFamily;
  /** Case liên quan: id → các quan hệ. */
  related: { id: string; name: string; relations: Relation[] }[];
}

const cache = new WeakMap<readonly AlgorithmCase[], Map<string, SolutionInfo>>();

/** Phân tích toàn bộ danh sách case (được cache theo mảng). */
export function solutionInfo(cases: readonly AlgorithmCase[]): Map<string, SolutionInfo> {
  const hit = cache.get(cases);
  if (hit) return hit;

  const cores = new Map(cases.map((c) => [c.id, new Set(c.moves.map((alg) => format(core(parse(alg)))))]));
  const related = new Map<string, Map<string, Set<Relation>>>(cases.map((c) => [c.id, new Map()]));
  const parent = new Map(cases.map((c) => [c.id, c.id]));
  const find = (id: string): string => (parent.get(id) === id ? id : find(parent.get(id)!));

  for (const a of cases) {
    for (const alg of a.moves) {
      const moves = parse(alg);
      const mirrored = mirror(a.type, moves);
      const transforms: [Relation, Move[] | null][] = [
        ['mirror', mirrored],
        ['inverse', invert(moves)],
        ['mirror-inverse', mirrored && invert(mirrored)],
      ];
      for (const [relation, transformed] of transforms) {
        if (!transformed) continue;
        const key = format(core(transformed));
        for (const b of cases) {
          if (b === a || b.type !== a.type || !cores.get(b.id)!.has(key)) continue;
          const links = related.get(a.id)!;
          if (!links.has(b.id)) links.set(b.id, new Set());
          links.get(b.id)!.add(relation);
          related.get(b.id)!.has(a.id) || related.get(b.id)!.set(a.id, new Set());
          related.get(b.id)!.get(a.id)!.add(relation);
          if (relation === 'mirror') parent.set(find(a.id), find(b.id)); // đối xứng gương → cùng họ
        }
      }
    }
  }

  // Kỹ thuật của từng case (thử cả công thức gương để quy tắc đối xứng), rồi lấy quy tắc
  // cụ thể nhất trong nhóm đối xứng để hai case gương luôn chung họ.
  const ruleIndex = new Map<string, number>();
  for (const c of cases) {
    const moves = core(parse(c.moves[0] ?? ''));
    const mirrored = mirror(c.type, moves);
    ruleIndex.set(c.id, RULES[c.type].findIndex((r) => r.test(moves) || (mirrored !== null && r.test(core(mirrored)))));
  }
  const best = new Map<string, number>();
  for (const c of cases) {
    const root = find(c.id);
    best.set(root, Math.min(best.get(root) ?? Infinity, ruleIndex.get(c.id)!));
  }

  const byId = new Map(cases.map((c) => [c.id, c]));
  const result = new Map<string, SolutionInfo>();
  for (const c of cases) {
    const index = best.get(find(c.id))!;
    const rule = RULES[c.type][index]!;
    result.set(c.id, {
      family: { id: `${c.type}:${rule.id}`, label: rule.label(), order: index },
      related: [...related.get(c.id)!].map(([id, relations]) => ({
        id,
        name: String(byId.get(id)!.name),
        relations: (['mirror', 'inverse', 'mirror-inverse'] as const).filter((r) => relations.has(r)),
      })),
    });
  }
  cache.set(cases, result);
  return result;
}

/** Sắp xếp case theo họ cách giải; trong họ, case đối xứng đứng cạnh nhau. */
export function sortBySolution(list: readonly AlgorithmCase[], info: Map<string, SolutionInfo>): AlgorithmCase[] {
  const position = new Map(list.map((c, i) => [c.id, i]));
  const anchor = new Map<string, number>();
  for (const c of list) {
    const twins = info.get(c.id)!.related.filter((r) => r.relations.some((x) => x !== 'inverse') && position.has(r.id));
    anchor.set(c.id, Math.min(position.get(c.id)!, ...twins.map((r) => position.get(r.id)!)));
  }
  return [...list].sort(
    (a, b) =>
      info.get(a.id)!.family.order - info.get(b.id)!.family.order ||
      anchor.get(a.id)! - anchor.get(b.id)! ||
      position.get(a.id)! - position.get(b.id)!,
  );
}

export const relationLabel = (relation: Relation) =>
  relation === 'mirror'
    ? t('Đối xứng', 'Mirror')
    : relation === 'inverse'
      ? t('Nghịch đảo', 'Inverse')
      : t('Đối xứng nghịch đảo', 'Mirrored inverse');
