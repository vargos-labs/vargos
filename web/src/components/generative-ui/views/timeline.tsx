import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Timeline({ block }: ViewProps) {
  return block.type === 'timeline' ? <ol className={styles.timeline}>{block.items.map((item, i) => <li key={i}>{item.time && <small>{item.time}</small>}<strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}</li>)}</ol> : null;
}
