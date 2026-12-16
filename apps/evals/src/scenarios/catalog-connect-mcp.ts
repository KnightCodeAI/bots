import { catalogConnection } from '../world/app-catalog.ts';

export default catalogConnection({
  id: 'catalog-connect-mcp',
  appId: 'clickup',
  name: 'ClickUp',
  prompt: 'Can you connect my ClickUp account?',
});
