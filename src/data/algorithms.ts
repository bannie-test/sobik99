import raw from '../cube-tools/data/algorithms.js';
import { algorithmLabel, caseGroup, caseRecognition } from '../cube-tools/data/algorithm-text.js';
import { caseCube, caseDiagram } from '../cube-tools/components/diagrams.js';
import { caseOf } from '../cube-tools/core/cfop.js';
import type { AlgorithmCase, CasePhase } from './types';

export const cases: AlgorithmCase[] = raw.map((entry) => {
  const type = entry.type as CasePhase;
  return {
    id: entry.id,
    name: entry.name,
    type,
    group: entry.group,
    group_vi: caseGroup(entry),
    recognition: caseRecognition(entry),
    moves: entry.algs.map(({ alg }) => alg),
    source: entry.algs[0]?.source ?? '',
    variants: entry.algs.map((algorithm) => {
      const classified = caseOf(type, algorithm.alg);
      const setup: string = 'setup' in classified ? classified.setup : entry.setup;
      return {
        alg: algorithm.alg,
        label: algorithmLabel(algorithm),
        setup: `z2 ${setup}`,
        image: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(caseDiagram(entry, setup)),
      };
    }),
  };
});

const svgUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const cubeImages = new Map<string, string>();

/** Hình khối tĩnh (3/4) của một cách giải, vẽ khi cần và lưu lại. */
export function cubeImage(item: AlgorithmCase, variantIndex: number): string {
  const key = `${item.id}:${variantIndex}`;
  let url = cubeImages.get(key);
  if (!url) {
    const entry = raw.find((e) => e.id === item.id)!;
    const setup = item.variants[variantIndex]!.setup.replace(/^z2\s*/, '');
    url = svgUrl(caseCube(entry, setup));
    cubeImages.set(key, url);
  }
  return url;
}
