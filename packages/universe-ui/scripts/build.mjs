import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(pkgRoot, '..', '..');
const distDir = path.join(pkgRoot, 'dist');

if (existsSync(distDir)) {
  rmSync(distDir, { recursive: true, force: true });
}

const ngcEntry = path.join(repoRoot, 'node_modules', '@angular', 'compiler-cli', 'bundles', 'src', 'bin', 'ngc.js');
if (existsSync(ngcEntry)) {
  execFileSync(process.execPath, [ngcEntry, '-p', path.join(pkgRoot, 'tsconfig.lib.json')], {
    cwd: pkgRoot,
    stdio: 'inherit',
  });
} else {
  const ngcBin = path.join(repoRoot, 'node_modules', '.bin', 'ngc');
  execFileSync('cmd.exe', ['/c', `${ngcBin}.cmd`, '-p', path.join(pkgRoot, 'tsconfig.lib.json')], {
    cwd: pkgRoot,
    stdio: 'inherit',
  });
}
