import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const stage = join(here, 'stage');
const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
const product = readJson(join(root, 'package.json'));
if (readJson(join(here, 'package.json')).version !== product.version) {
  throw new Error('The macOS package version must match the app version.');
}

if (existsSync(stage)) {
  // Preserve an earlier stage for inspection while replacing the build input.
  const previous = mkdtempSync(join(here, 'stage-'));
  renameSync(stage, join(previous, 'app'));
}
mkdirSync(stage, { recursive: true });
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (entry.isFile() && /\.(?:js|html|css|png)$/.test(entry.name)) {
    cpSync(join(root, entry.name), join(stage, entry.name));
  }
}
for (const directory of ['assets', 'data', 'training', 'vendor', 'local-runtime', 'speech-runtime', 'reading-runtime', 'translation-runtime']) {
  cpSync(join(root, directory), join(stage, directory), {
    recursive: true,
    filter: source => !source.split(/[\\/]/).includes('node_modules')
  });
}

function install(directory, dependencies) {
  if (dependencies) writeFileSync(join(directory, 'package.json'), JSON.stringify({ private: true, dependencies }));
  execFileSync('npm', [dependencies ? 'install' : 'ci', '--omit=dev', '--no-audit', '--no-fund'], {
    cwd: directory,
    stdio: 'inherit',
    env: { ...process.env, NODE_LLAMA_CPP_SKIP_DOWNLOAD: 'true' }
  });
}

install(stage, product.dependencies);
for (const [directory, dependency] of [['local-runtime','node-llama-cpp'], ['speech-runtime','sherpa-onnx-node']]) {
  const target = join(stage, directory);
  const { dependencies } = readJson(join(target, 'package.json'));
  install(target, { [dependency]: dependencies[dependency] });
}
install(join(stage, 'reading-runtime'));
