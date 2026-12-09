import { useState } from 'react';
import { cubeImage } from '../../data/algorithms';
import type { AlgorithmCase } from '../../data/types';
import { t } from '../../cube-tools/utils/i18n.js';
import { relationLabel, type SolutionInfo } from './solutionFamilies';

export type ImageStyle = 'flat' | 'cube';

interface Props {
  item: AlgorithmCase;
  learned: boolean;
  onPlay: (variant: number) => void;
  onToggleLearned: (id: string) => void;
  /** Bật: có mô hình 3D hướng dẫn, nhận diện, quan hệ. Tắt: chỉ hình, công thức, bước tái hiện.
   *  Kiểu hình (mặt phẳng / khối tĩnh) áp dụng cho cả hai chế độ. */
  guide3d?: boolean;
  imageStyle?: ImageStyle;
  solution?: SolutionInfo;
  bySolution?: boolean;
  onJump?: (id: string) => void;
}

/** Bỏ phép xoay z2 (chỉ dùng để đưa mô hình 3D về mặt vàng ở trên). */
export const reproduceMoves = (setup: string): string => setup.replace(/^z2\s*/, '');

export function CaseCard({ item, learned, onToggleLearned, onPlay, guide3d = true, imageStyle = 'flat', solution, bySolution = false, onJump }: Props) {
  const [variantIndex, setVariantIndex] = useState(0);
  const variant = item.variants[variantIndex] ?? item.variants[0]!;
  const name = String(item.name);
  const cube = imageStyle === 'cube';

  return (
    <article id={`case-${item.id}`} className={`algorithm-card${guide3d ? '' : ' is-minimal'}`}>
      <div className="case-heading">
        <strong>{name}</strong>
        <button
          className="learn-toggle"
          aria-pressed={learned}
          aria-label={`${t("Đánh dấu đã học", "Mark learned")} ${item.id}`}
          onClick={() => onToggleLearned(item.id)}
        >
          {learned ? '✓' : '○'}
        </button>
      </div>
      <img
        className={cube ? 'case-cube' : undefined}
        src={cube ? cubeImage(item, variantIndex) : variant.image}
        alt={`${name} · ${cube ? t('Khối tĩnh, mặt vàng ở trên', 'Static cube, yellow on top') : t('Sơ đồ 2D, mặt vàng ở trên', '2D diagram, yellow on top')}`}
        loading="lazy"
      />
      {guide3d && <div className="case-recognition">
        <small>{bySolution && solution ? solution.family.label : item.group_vi}</small>
        {item.recognition && <details>
          <summary>{t('Cách nhận diện', 'Recognition')}</summary>
          <p>{item.recognition}</p>
        </details>}
        {solution && solution.related.length > 0 && <ul className="case-related" aria-label={t('Case liên quan', 'Related cases')}>
          {solution.related.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => onJump?.(r.id)}>
                {r.relations.map(relationLabel).join(' · ')}: {r.name}
              </button>
            </li>
          ))}
        </ul>}
      </div>}
      <label className="variant-label">
        {t("Cách giải", "Variant")}
        <select value={variantIndex} onChange={(e) => setVariantIndex(Number(e.target.value))}>
          {item.variants.map((v, i) => (
            <option key={i} value={i}>
              {i + 1} · {v.label}
            </option>
          ))}
        </select>
      </label>
      <code className="case-alg">{variant.alg}</code>
      <p className="case-reproduce">
        <span>{t('Tái hiện', 'Setup')}</span>
        <code>{reproduceMoves(variant.setup)}</code>
      </p>
      {guide3d && <div className="actions">
        <button className="small-button primary block" onClick={() => onPlay(variantIndex)}>
          {t("▶ Xem cách xoay", "▶ Watch algorithm")}
        </button>
      </div>}
    </article>
  );
}
