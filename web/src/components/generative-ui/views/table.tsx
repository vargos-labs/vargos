import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Table({ block }: ViewProps) {
  if (block.type !== 'table') return null;
  return <div className={styles.table} role="region" aria-label="Data table" tabIndex={0}><table><thead><tr>{block.columns.map((label, i) => <th scope="col" key={i}>{label}</th>)}</tr></thead><tbody>{block.rows.map((row, i) => <tr key={i}>{block.columns.map((_, j) => <td key={j}>{row[j] ?? '—'}</td>)}</tr>)}</tbody></table></div>;
}
