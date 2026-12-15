import { useRef } from 'react';
import { ArrowLeft, GripHorizontal, Ellipsis, Columns2, Maximize2, Minimize2, Pin, X } from 'lucide-react';
import type { Point } from '@/lib/spatial/gestures';
import styles from '@/app/v2/world.module.css';
interface Props {
  title: string; mobile: boolean; foreground: boolean; expanded: boolean; pinned: boolean;
  onBack: () => void; onPin: () => void; onClose: () => void; onExpand: () => void;
  onCompare?: () => void;
  onMenu: (element: HTMLButtonElement) => void;
  onBeginMove: () => void;
  onMove: (point: Point) => void;
}
export function PanelToolbar(props: Props) {
  const drag = useRef<{ pointer: number; x: number; y: number; left: number; top: number; width: number } | null>(null);
  const move = (x: number, y: number, width: number) => props.onMove({ x: Math.max(8, Math.min(innerWidth - width - 8, x)), y: Math.max(80, Math.min(innerHeight - 120, y)) });
  return <div className={styles.surfaceTop}>
    <button onClick={props.onBack} aria-label={props.foreground ? 'Return to previous view' : 'Focus panel'} title="Back"><ArrowLeft /></button>
    {!props.mobile && <button className={styles.panelGrip} aria-label={`Move ${props.title} panel`} title="Drag to move; arrow keys to move" disabled={props.expanded}
      onPointerDown={event => {
        if (event.button !== 0) return;
        props.onBeginMove(); event.preventDefault();
        const rect = event.currentTarget.closest('section')!.getBoundingClientRect();
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, width: rect.width };
        event.currentTarget.setPointerCapture(event.pointerId);
      }} onPointerMove={event => {
        const current = drag.current;
        if (current?.pointer === event.pointerId) move(current.left + event.clientX - current.x, current.top + event.clientY - current.y, current.width);
      }} onPointerUp={event => { drag.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
      onPointerCancel={() => { drag.current = null; }} onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        props.onBeginMove(); event.preventDefault();
        const rect = event.currentTarget.closest('section')!.getBoundingClientRect();
        move(rect.left + (event.key === 'ArrowRight' ? 24 : event.key === 'ArrowLeft' ? -24 : 0), rect.top + (event.key === 'ArrowDown' ? 24 : event.key === 'ArrowUp' ? -24 : 0), rect.width);
      }}><GripHorizontal /><span className={styles.panelLabel}>{props.title}</span></button>}
    <button onClick={event => props.onMenu(event.currentTarget)} aria-label={`Actions for ${props.title}`} title="Object actions"><Ellipsis /></button>
    {!props.mobile && props.onCompare && <button onClick={props.onCompare} aria-label="Compare with another object"><Columns2 /></button>}
    {!props.mobile && <button onClick={props.onExpand} aria-label={props.expanded ? 'Restore panel size' : 'Expand panel'} aria-pressed={props.expanded}>{props.expanded ? <Minimize2 /> : <Maximize2 />}</button>}
    <button onClick={props.onPin} aria-label={props.pinned ? 'Unpin panel' : 'Pin panel'} aria-pressed={props.pinned}><Pin /></button>
    <button onClick={props.onClose} aria-label="Close panel"><X /></button>
  </div>;
}
