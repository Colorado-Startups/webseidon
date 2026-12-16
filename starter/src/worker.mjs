import * as harbor from './harbor-model.mjs';
import { createMcpWorker } from './mcp-handler.mjs';
import site from '../.webseidon/harbor.json' with { type: 'json' };

export default createMcpWorker(harbor, site);
