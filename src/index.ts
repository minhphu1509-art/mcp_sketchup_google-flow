#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadConfig } from './config.js';
import { FlowBrowserManager } from './flow/browser.js';
import { FlowController } from './flow/controller.js';
import { registerMcpTools } from './mcp/tools.js';
import { RenderPipelineService } from './pipeline/render_service.js';
import { SketchUpClient } from './sketchup/client.js';

export function createServer() {
  const config = loadConfig();

  const sketchupClient = new SketchUpClient({
    host: config.sketchupHost,
    port: config.sketchupPort,
    timeoutMs: config.sketchupTimeoutMs,
  });

  const browserManager = new FlowBrowserManager({
    flowUrl: config.flowUrl,
    cdpUrl: config.flowCdpUrl,
    userDataDir: config.flowUserDataDir,
  });

  const flowController = new FlowController(browserManager);
  const pipeline = new RenderPipelineService(sketchupClient, flowController, config);

  const server = new McpServer({
    name: 'sketchup-flow-render-mcp',
    version: '1.0.0',
  });

  registerMcpTools(server, pipeline);

  return { server, browserManager, pipeline };
}

async function main() {
  const { server, browserManager } = createServer();
  const transport = new StdioServerTransport();

  const shutdown = async () => {
    await browserManager.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await server.connect(transport);
}

const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith('index.js') || process.argv[1].endsWith('index.ts'));

if (isDirectExecution) {
  main().catch((error) => {
    console.error('[sketchup-flow-render-mcp] Fatal startup error:', error);
    process.exit(1);
  });
}
