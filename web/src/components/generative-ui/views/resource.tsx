import type { ViewProps } from '../types';
import { ResourceActions } from '../actions';
import Facts from './facts';
import styles from '../ui.module.css';
export default function Resource(props: ViewProps) {
  if (props.block.type !== 'resource') return null;
  const resource = props.resources.get(props.block.target);
  if (!resource) return <p role="status">This resource is no longer available.</p>;
  return <article className={styles.resource}>
    <header><h2>{resource.title}</h2><span>{resource.stale ? 'Last known state' : resource.status.label}</span></header>
    <p>{resource.summary}</p>
    {resource.facts && <Facts {...props} block={{ type: 'facts', items: [...resource.facts] }} />}
    <ResourceActions {...props} resource={resource} />
  </article>;
}

export const resourceView = true;
