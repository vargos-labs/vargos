import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Disclosure({ block }: ViewProps) {
  return block.type === 'disclosure' ? <details className={styles.disclosure}><summary>{block.title}</summary><p>{block.text}</p></details> : null;
}
