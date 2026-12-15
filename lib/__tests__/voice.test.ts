import { describe, expect, it } from 'vitest';
import { workspaceCommandSchema } from '../voice.js';

describe('workspace presentation', () => {
  it('accepts mixed content without requiring a domain-specific data shape', () => {
    expect(workspaceCommandSchema.parse({ action: 'present', document: {
      title: 'Runtime', blocks: [
        { type: 'text', text: 'Current runtime snapshot' },
        { type: 'list', items: ['Voice connected'] },
        { type: 'facts', items: [{ label: 'Sessions', value: '3' }] },
      ],
    } }).document?.blocks).toHaveLength(3);
  });
  it('keeps generated resource controls bound to an existing resource ID', () => {
    const result = workspaceCommandSchema.parse({ action: 'present', document: {
      title: 'Controls', blocks: [{ type: 'resource', target: 'service:memory', method: 'arbitrary.execute', params: { command: 'ignored' } }],
    } });
    expect(result.document?.blocks).toEqual([{ type: 'resource', target: 'service:memory' }]);
  });
  it('rejects executable blocks and oversized content', () => {
    for (const blocks of [[{ type: 'html', html: '<script />' }], [{ type: 'text', text: 'x'.repeat(6001) }]]) {
      expect(workspaceCommandSchema.safeParse({ action: 'present', document: { title: 'Test', blocks } }).success).toBe(false);
    }
  });
});


describe('expanded workspace blocks', () => {
  it('accepts the ten supported shapes together', () => {
    const blocks = [
      { type: 'table', columns: ['Name'], rows: [['Memory']] },
      { type: 'metrics', items: [{ label: 'Files', value: '12' }] },
      { type: 'progress', label: 'Indexed', value: 3, max: 4 },
      { type: 'timeline', items: [{ title: 'Started', time: '09:00' }] },
      { type: 'checklist', items: [{ label: 'Review', checked: false }] },
      { type: 'code', code: '<script>literal text</script>', language: 'html' },
      { type: 'disclosure', title: 'Details', text: 'More context' },
      { type: 'callout', tone: 'info', title: 'Snapshot', text: 'Reported values' },
      { type: 'links', items: [{ label: 'Docs', url: 'https://example.com' }] },
      { type: 'bars', items: [{ label: 'Completed', value: 3 }] },
    ];
    expect(workspaceCommandSchema.parse({ action: 'present', document: { title: 'Overview', blocks } }).document?.blocks).toHaveLength(10);
  });
  it.each([
    { type: 'links', items: [{ label: 'Unsafe', url: 'javascript:alert(1)' }] },
    { type: 'links', items: [{ label: 'Unsafe', url: 'data:text/html,test' }] },
    { type: 'progress', label: 'Invalid total', value: 1, max: 0 },
    { type: 'bars', items: [{ label: 'Invalid value', value: -1 }] },
    { type: 'table', columns: [], rows: [] },
  ])('rejects invalid block data: $type', block => {
    expect(workspaceCommandSchema.safeParse({ action: 'present', document: { title: 'Test', blocks: [block] } }).success).toBe(false);
  });
});


describe('workspace forms', () => {
  it('requires choices for select fields', () => {
    const document = { title: 'Question', blocks: [{ type: 'form', title: 'Where?', fields: [{ label: 'Channel', type: 'select' }] }] };
    expect(workspaceCommandSchema.safeParse({ action: 'present', document }).success).toBe(false);
  });
  it('accepts supported fields without executable submission actions', () => {
    const result = workspaceCommandSchema.parse({ action: 'present', document: { title: 'Question', blocks: [{ type: 'form', title: 'Preferences', fields: [{ label: 'Channel', type: 'select', options: ['Telegram'], required: true }, { label: 'Notes', type: 'textarea' }], method: 'channel.send' }] } });
    expect(result.document?.blocks[0]).not.toHaveProperty('method');
  });
});
