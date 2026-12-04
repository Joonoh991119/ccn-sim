import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATE = fileURLToPath(new URL('../skills/ccn-sim/assets/template/', import.meta.url));
const EXAMPLE_FILES = ['examples.js', 'examples.checks.mjs'];
const EXAMPLES_SCRIPT = /^<script src="examples\.js"><\/script>.*\n/m;
const IGNORED = ['.DS_Store', '.git'], OPTIONS = ['--bare', '--force'];
const templateFiles = (sub = '') => fs.readdirSync(path.join(TEMPLATE, sub), { withFileTypes: true }).flatMap(e => e.isDirectory() ? templateFiles(path.join(sub, e.name)) : [path.join(sub, e.name)]);
const LEGACY = [['modules/mslib.js', 'a model-scope app from before 2.0 (its library is MSLIB)'], ['engine.js', 'an existing ccn-sim app']];

export function scaffold(target, { bare = false, force = false } = {}) {
  let dir = path.resolve(target), backup = null;
  const link = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (link && link.isSymbolicLink()) { if (!fs.existsSync(dir)) throw new Error(`${dir} is a link to a folder that does not exist`); dir = fs.realpathSync(dir); }
  const page = path.join(TEMPLATE, 'index.html'), readme = path.join(TEMPLATE, 'README.md'), bullet = /^- `examples\.js` \+ `examples\.checks\.mjs`[\s\S]*?(?=^- )/m;
  const html = fs.readFileSync(page, 'utf8'), md = fs.readFileSync(readme, 'utf8'), a = md.indexOf('Ships with twenty-one examples'), b = md.indexOf('## Files');
  if (bare) {
    if (!EXAMPLES_SCRIPT.test(html)) throw new Error('the template index.html has no <script src="examples.js"> line to remove');
    if (a < 0 || b < a) throw new Error('the template README.md no longer has the examples section this script rewrites');
    if (!bullet.test(md)) throw new Error('the template README.md no longer has the examples.js bullet under "## Files"');
  }
  if (fs.existsSync(dir)) {
    if (!fs.statSync(dir).isDirectory()) throw new Error(`${dir} exists and is not a folder`);
    const blocked = templateFiles().flatMap(f => { const parts = f.split(path.sep), hit = [];
      for (let k = 1; k < parts.length; k++) { const d = path.join(dir, ...parts.slice(0, k)); if (fs.existsSync(d) && !fs.statSync(d).isDirectory()) hit.push(parts.slice(0, k).join('/')); }
      const full = path.join(dir, f); if (fs.existsSync(full) && fs.statSync(full).isDirectory()) hit.push(f);
      return hit; });
    if (blocked.length) throw new Error(`${dir}: ${[...new Set(blocked)].join(', ')} is a file where the template has a folder, or a folder where it has a file. Nothing was copied. Rename it or choose another folder.`);
    const held = fs.readdirSync(dir).filter(f => !IGNORED.includes(f));
    if (held.length && !force) {
      const kind = LEGACY.find(([f]) => fs.existsSync(path.join(dir, f)));
      throw new Error(`${dir} is not empty (${held.length} item${held.length > 1 ? 's' : ''}${kind ? '; it looks like ' + kind[1] : ''}). Nothing was copied. Choose an empty folder, or ask the user and pass --force: every file there with a template file's name (engine.js, engine.checks.mjs, README.md, ...) is then replaced, after a copy is kept in a .scaffold-backup-* folder.`);
    }
    if (held.length) {
      const clash = templateFiles().filter(f => fs.existsSync(path.join(dir, f)));
      if (clash.length) { backup = path.join(dir, '.scaffold-backup-' + new Date().toISOString().replace(/[:.]/g, '-'));
        for (const f of clash) { fs.mkdirSync(path.dirname(path.join(backup, f)), { recursive: true }); fs.copyFileSync(path.join(dir, f), path.join(backup, f)); } }
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(TEMPLATE, dir, { recursive: true });
  if (bare) {
    for (const f of EXAMPLE_FILES) fs.rmSync(path.join(dir, f), { force: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html.replace(EXAMPLES_SCRIPT, ''));
    fs.writeFileSync(path.join(dir, 'README.md'), (md.slice(0, a) + 'This app was made without the worked examples: it holds only the models in `engine.js`.\n\n' + md.slice(b)).replace(bullet, ''));
  }
  return { dir, bare, backup, files: fs.readdirSync(dir).sort() };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const argv = process.argv.slice(2), target = argv.find(a => !a.startsWith('--')), unknown = argv.filter(a => a.startsWith('--') && !OPTIONS.includes(a));
  if (!target || unknown.length) { console.error(`${unknown.length ? 'scaffold: unknown option ' + unknown.join(', ') + '. Nothing was copied.\n' : ''}usage: node scaffold.mjs <target-dir> [--bare] [--force]`); process.exit(2); }
  try {
    const r = scaffold(target, { bare: argv.includes('--bare'), force: argv.includes('--force') });
    console.log(`created ${r.dir}${r.bare ? ' (bare: no worked examples)' : ''}\n  ${r.files.join('  ')}`);
    if (r.backup) console.log(`  the files that were replaced are kept in ${r.backup}`);
    console.log(r.bare ? '  next: add a model to engine.js (README.md shows the entry), then: node validate.mjs' : '  next: node validate.mjs, then open index.html');
  } catch (e) { console.error('scaffold: ' + e.message); process.exit(1); }
}
