import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Callout({ block }: ViewProps) {
  return block.type === 'callout' ? <aside className={styles.callout} data-tone={block.tone}><strong>{block.title}</strong><p>{block.text}</p></aside> : null;
}
