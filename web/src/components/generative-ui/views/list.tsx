import type { ViewProps } from '../types';
export default function List({ block }: ViewProps) {
  return block.type === 'list' ? <ul>{block.items.map((item, index) => <li key={index}>{item}</li>)}</ul> : null;
}
