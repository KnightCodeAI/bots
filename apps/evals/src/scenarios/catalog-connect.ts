import { catalogConnection } from '../world/app-catalog.ts';

export default {
  ...catalogConnection({
    id: 'catalog-connect',
    appId: 'trello',
    name: 'Trello',
    prompt: 'Connect my Trello account.',
  }),
  set: 'happy-path' as const,
};
