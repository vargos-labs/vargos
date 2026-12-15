import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Bars({ block }: ViewProps) {
  if (block.type !== 'bars') return null;
  const max = Math.max(...block.items.map(item => item.value)) || 1;
  return <dl className={styles.bars}>{block.items.map((item, i) => <div key={i}><dt>{item.label}</dt><dd>{item.value.toLocaleString()} {block.unit}<span aria-hidden="true" style={{ width: `${item.value / max * 100}%` }} /></dd></div>)}</dl>;
}
