import path from 'node:path';

export interface AppConfig {
  sketchupHost: string;
  sketchupPort: number;
  sketchupTimeoutMs: number;
  flowUrl: string;
  flowCdpUrl: string;
  flowUserDataDir: string;
  renderOutputDir: string;
  defaultMaxCredits: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const cwd = process.cwd();
  const parsedPort = Number.parseInt(env.SKETCHUP_PORT ?? '9876', 10);
  const parsedTimeout = Number.parseInt(env.SKETCHUP_TIMEOUT_MS ?? '30000', 10);
  const parsedCredits = Number.parseInt(env.DEFAULT_MAX_CREDITS ?? '25', 10);

  return {
    sketchupHost: env.SKETCHUP_HOST ?? '127.0.0.1',
    sketchupPort: Number.isFinite(parsedPort) ? parsedPort : 9876,
    sketchupTimeoutMs: Number.isFinite(parsedTimeout) ? parsedTimeout : 30000,
    flowUrl: env.FLOW_URL ?? 'https://flow.google.com',
    flowCdpUrl: env.FLOW_CDP_URL ?? 'http://127.0.0.1:9222',
    flowUserDataDir: path.resolve(cwd, env.FLOW_USER_DATA_DIR ?? '.chrome-profile'),
    renderOutputDir: path.resolve(cwd, env.RENDER_OUTPUT_DIR ?? 'renders'),
    defaultMaxCredits: Number.isFinite(parsedCredits) ? parsedCredits : 25,
  };
}
