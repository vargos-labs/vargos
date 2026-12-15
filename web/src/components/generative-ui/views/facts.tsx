import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Facts({ block }: ViewProps) {
  return block.type === 'facts' ? <dl className={styles.facts}>{block.items.map((item, index) => <div key={index}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl> : null;
}
