import type { LiveResource } from '@/lib/spatial/live';
import type { ViewProps } from './types';
import styles from './ui.module.css';

export function ResourceActions({ resource, operations, runAction }: Pick<ViewProps, 'operations' | 'runAction'> & { resource: LiveResource }) {
  const operation = operations[resource.id];
  return <>
    {!!resource.actions.length && <div className={styles.actions}>
      {resource.actions.map(action => <button key={action.id}
        disabled={!!action.disabledReason || resource.stale || operation?.busy}
        title={action.disabledReason} onClick={() => runAction(resource, action)}>
        {action.label}
      </button>)}
    </div>}
    {operation && <p role={operation.failed ? 'alert' : 'status'}>{operation.message}</p>}
  </>;
}
