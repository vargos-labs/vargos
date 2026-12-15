import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Progress({ block }: ViewProps) {
  if (block.type !== 'progress') return null;
  return <div className={styles.progress}><span>{block.label} · {Math.round(Math.min(1, block.value / block.max) * 100)}%</span><progress aria-label={block.label} value={block.value} max={block.max} /></div>;
}
