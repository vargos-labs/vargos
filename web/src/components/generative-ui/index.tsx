import { views, resourceViews } from './registry';
import type { ViewProps } from './types';
export const workspaceResourceViews = resourceViews;
export const workspaceViews = Object.keys(views);
export function WorkspaceBlock(props: ViewProps) {
  const name = props.block.type === 'resource' ? props.block.view ?? 'resource' : props.block.type;
  const View = views[name];
  return View ? <View {...props} /> : <p role="status">View unavailable: {name}</p>;
}
