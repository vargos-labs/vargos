import type { ViewProps } from '../types';
export default function Text({ block }: ViewProps) {
  return block.type === 'text' ? <p style={{ whiteSpace: 'pre-wrap' }}>{block.text}</p> : null;
}
