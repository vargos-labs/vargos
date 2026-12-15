import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import type { ViewProps } from '../types';
import styles from '../ui.module.css';

export default function Form(props: ViewProps) {
  if (props.block.type !== 'form') return null;
  return <QuestionForm key={JSON.stringify(props.block)} {...props} block={props.block} />;
}
function QuestionForm({ block, submitText, connected }: Omit<ViewProps, 'block'> & { block: Extract<ViewProps['block'], { type: 'form' }> }) {
  const id = useId();
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  return <form className={styles.form} aria-label={block.title} onSubmit={async event => {
    event.preventDefault();
    if (state !== 'idle') return;
    const data = new FormData(event.currentTarget);
    const answers = block.fields.map((field, index) => ({ question: field.label, answer: field.type === 'checkbox' ? data.has(String(index)) : String(data.get(String(index)) ?? '') }));
    setState('sending'); setError('');
    try { await submitText(`Form response: ${block.title}\n${JSON.stringify(answers)}`); setState('sent'); }
    catch (error) { setState('idle'); setError(error instanceof Error ? error.message : 'Unable to submit.'); }
  }}>
    <h2>{block.title}</h2>
    <fieldset disabled={!connected || state !== 'idle'}>
      {block.fields.map((field, index) => <div key={index}>
        <label htmlFor={`${id}-${index}`}>{field.label}{field.required ? ' *' : ''}</label>
        {field.type === 'textarea' ? <Textarea id={`${id}-${index}`} name={String(index)} required={field.required} maxLength={1000} />
          : field.type === 'select' ? <select id={`${id}-${index}`} name={String(index)} required={field.required} defaultValue="">
            <option value="">Choose…</option>{field.options?.map((option, i) => <option key={i} value={option}>{option}</option>)}
          </select> : <Input id={`${id}-${index}`} name={String(index)} type={field.type} required={field.required} maxLength={1000} step={field.type === 'number' ? 'any' : undefined} />}
      </div>)}
      <Button type="submit">{state === 'sending' ? 'Sending…' : state === 'sent' ? 'Sent' : 'Send answer'}</Button>
    </fieldset>
    {!connected && <p>Connect voice to send your answer.</p>}
    {state === 'sent' && <p role="status">Answer sent to the conversation.</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}
