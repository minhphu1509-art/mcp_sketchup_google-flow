import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';

const rootDir = process.cwd();
const extDir = path.join(rootDir, 'sketchup_extension');
const distDir = path.join(rootDir, 'dist');
const outPath = path.join(distDir, 'su_flow_bridge.rbz');

fs.mkdirSync(distDir, { recursive: true });

const output = fs.createWriteStream(outPath);
const archive = archiver('zip', { zlib: { level: 9 } });

const done = new Promise((resolve, reject) => {
  output.on('close', resolve);
  archive.on('error', reject);
});

archive.pipe(output);
archive.file(path.join(extDir, 'su_flow_bridge.rb'), { name: 'su_flow_bridge.rb' });
archive.directory(path.join(extDir, 'su_flow_bridge'), 'su_flow_bridge');

await archive.finalize();
await done;

console.log(`Packed SketchUp Ruby Extension: ${outPath} (${archive.pointer()} bytes)`);
