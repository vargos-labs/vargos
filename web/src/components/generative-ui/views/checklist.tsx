import type { ViewProps } from '../types';
import styles from '../ui.module.css';
export default function Checklist({ block }: ViewProps) {
  return block.type === 'checklist' ? <fieldset className={styles.checklist}><legend>Checklist · local to this view, not saved</legend>{block.items.map((item, i) => <label key={`${i}:${item.label}:${item.checked}`}><input type="checkbox" defaultChecked={item.checked} />{item.label}</label>)}</fieldset> : null;
}
