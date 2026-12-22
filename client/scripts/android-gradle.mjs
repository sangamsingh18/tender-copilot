import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const tasks = process.argv.slice(2);
if (!tasks.length || tasks.some(task => !['assembleDebug', 'assembleRelease', 'bundleRelease', 'lint', 'test'].includes(task))) {
  throw new Error('Unsupported Android build task');
}
const windows = process.platform === 'win32';
const result = spawnSync(windows ? 'cmd.exe' : 'sh',
  windows ? ['/d', '/c', 'gradlew.bat', ...tasks] : ['./gradlew', ...tasks],
  { cwd: fileURLToPath(new URL('../android/', import.meta.url)), stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
