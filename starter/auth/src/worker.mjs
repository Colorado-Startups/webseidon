import * as harbor from './harbor-model.mjs';
import { createMcpWorker } from './mcp-handler.mjs';
import { createStarterAuthWorker } from './auth-handler.mjs';
import site from '../.webseidon/harbor.json' with { type: 'json' };

export default createStarterAuthWorker(harbor, site, createMcpWorker);
