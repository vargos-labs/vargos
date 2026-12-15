import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Metrics({ block }: ViewProps) {
  return block.type === 'metrics' ? <dl className={styles.metrics}>{block.items.map((item, i) => <div key={i}><dt>{item.label}</dt><dd>{item.value}</dd>{item.detail && <small>{item.detail}</small>}</div>)}</dl> : null;
}
