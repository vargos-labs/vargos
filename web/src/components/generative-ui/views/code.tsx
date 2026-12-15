import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Code({ block }: ViewProps) {
  return block.type === 'code' ? <div className={styles.code}>{block.language && <small>{block.language}</small>}<pre tabIndex={0} aria-label="Code snippet"><code>{block.code}</code></pre></div> : null;
}
