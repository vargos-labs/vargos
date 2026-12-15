import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Links({ block }: ViewProps) {
  return block.type === 'links' ? <ul className={styles.links}>{block.items.map((item, i) => /^https?:\/\//i.test(item.url) ? <li key={i}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.label} ↗</a></li> : <li key={i}>{item.label} · unsupported link</li>)}</ul> : null;
}
