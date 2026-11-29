import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const isDryRun = process.argv.includes('--dry-run');
const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const extSourceDir = path.join(rootDir, 'sketchup_extension');

function findSketchUpPluginDirs() {
  const appData = process.env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming');
  const sketchupBase = path.join(appData, 'SketchUp');
  if (!fs.existsSync(sketchupBase)) return [];

  return fs
    .readdirSync(sketchupBase, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^SketchUp\s+20\d{2}$/i.test(d.name))
    .map((d) => path.join(sketchupBase, d.name, 'SketchUp', 'Plugins'))
    .filter((pluginsDir) => fs.existsSync(pluginsDir));
}

function findChromePath() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ];
  return candidates.find((p) => p && fs.existsSync(p)) ?? null;
}

function installSketchUpExtension(pluginsDir) {
  const targetLoader = path.join(pluginsDir, 'su_flow_bridge.rb');
  const targetSubdir = path.join(pluginsDir, 'su_flow_bridge');

  if (!isDryRun) {
    fs.copyFileSync(path.join(extSourceDir, 'su_flow_bridge.rb'), targetLoader);
    fs.mkdirSync(targetSubdir, { recursive: true });
    for (const file of fs.readdirSync(path.join(extSourceDir, 'su_flow_bridge'))) {
      fs.copyFileSync(
        path.join(extSourceDir, 'su_flow_bridge', file),
        path.join(targetSubdir, file),
      );
    }
  }
  return { pluginsDir, targetLoader, targetSubdir };
}

function writeMcpClientConfig() {
  fs.mkdirSync(distDir, { recursive: true });
  const configPath = path.join(distDir, 'mcp-client-config.json');
  const forward = (p) => p.split(path.sep).join('/');

  const payload = {
    mcpServers: {
      'sketchup-flow-render': {
        command: 'node',
        args: [forward(path.join(distDir, 'index.js'))],
        env: {
          SKETCHUP_HOST: '127.0.0.1',
          SKETCHUP_PORT: '9876',
          FLOW_CDP_URL: 'http://127.0.0.1:9222',
          FLOW_URL: 'https://flow.google.com',
          RENDER_OUTPUT_DIR: forward(path.join(rootDir, 'renders')),
          DEFAULT_MAX_CREDITS: '25',
        },
      },
    },
  };

  if (!isDryRun) {
    fs.writeFileSync(configPath, JSON.stringify(payload, null, 2), 'utf8');
  }
  return { configPath, payload };
}

const pluginDirs = findSketchUpPluginDirs();
const installedTargets = pluginDirs.map(installSketchUpExtension);
const chromePath = findChromePath();
const { configPath } = writeMcpClientConfig();

const summary = {
  dryRun: isDryRun,
  sketchupPluginsDetected: pluginDirs.length,
  installedExtensions: installedTargets.map((t) => t.pluginsDir),
  rbzFallback: path.join(distDir, 'su_flow_bridge.rbz'),
  chromeFound: Boolean(chromePath),
  chromePath,
  mcpConfigGenerated: configPath,
};

console.log(JSON.stringify(summary, null, 2));
