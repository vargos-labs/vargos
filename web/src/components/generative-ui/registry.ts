// Generated from views/*.tsx by generate.mjs. Do not edit.
import type { ComponentType } from 'react';
import type { ViewProps } from './types';
import * as Module0 from './views/bars';
import * as Module1 from './views/callout';
import * as Module2 from './views/checklist';
import * as Module3 from './views/code';
import * as Module4 from './views/disclosure';
import * as Module5 from './views/facts';
import * as Module6 from './views/form';
import * as Module7 from './views/links';
import * as Module8 from './views/list';
import * as Module9 from './views/metrics';
import * as Module10 from './views/progress';
import * as Module11 from './views/resource';
import * as Module12 from './views/table';
import * as Module13 from './views/text';
import * as Module14 from './views/timeline';
export const views: Record<string, ComponentType<ViewProps>> = {
  'bars': Module0.default,
  'callout': Module1.default,
  'checklist': Module2.default,
  'code': Module3.default,
  'disclosure': Module4.default,
  'facts': Module5.default,
  'form': Module6.default,
  'links': Module7.default,
  'list': Module8.default,
  'metrics': Module9.default,
  'progress': Module10.default,
  'resource': Module11.default,
  'table': Module12.default,
  'text': Module13.default,
  'timeline': Module14.default,
};
export const resourceViews = [('resourceView' in Module0 && Module0.resourceView === true) ? 'bars' : null, ('resourceView' in Module1 && Module1.resourceView === true) ? 'callout' : null, ('resourceView' in Module2 && Module2.resourceView === true) ? 'checklist' : null, ('resourceView' in Module3 && Module3.resourceView === true) ? 'code' : null, ('resourceView' in Module4 && Module4.resourceView === true) ? 'disclosure' : null, ('resourceView' in Module5 && Module5.resourceView === true) ? 'facts' : null, ('resourceView' in Module6 && Module6.resourceView === true) ? 'form' : null, ('resourceView' in Module7 && Module7.resourceView === true) ? 'links' : null, ('resourceView' in Module8 && Module8.resourceView === true) ? 'list' : null, ('resourceView' in Module9 && Module9.resourceView === true) ? 'metrics' : null, ('resourceView' in Module10 && Module10.resourceView === true) ? 'progress' : null, ('resourceView' in Module11 && Module11.resourceView === true) ? 'resource' : null, ('resourceView' in Module12 && Module12.resourceView === true) ? 'table' : null, ('resourceView' in Module13 && Module13.resourceView === true) ? 'text' : null, ('resourceView' in Module14 && Module14.resourceView === true) ? 'timeline' : null].filter((name): name is string => name !== null);
