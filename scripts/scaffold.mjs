import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATE = fileURLToPath(new URL('../skills/ccn-sim/assets/template/', import.meta.url));
const EXAMPLE_FILES = ['examples.js', 'examples.checks.mjs'];
const EXAMPLES_SCRIPT = /^<script src="examples\.js"><\/script>.*\n/m;
const IGNORED = ['.DS_Store', '.git'];
const templateFiles = (sub = '') => fs.readdirSync(path.join(TEMPLATE, sub), { withFileTypes: true }).flatMap(e => e.isDirectory() ? templateFiles(path.join(sub, e.name)) : [path.join(sub, e.name)]);
const LEGACY = [['modules/mslib.js', 'a model-scope app from before 2.0 (its library is MSLIB)'], ['engine.js', 'an existing ccn-sim app']];

export function scaffold(target, { bare = false, force = false } = {}) {
  let dir = path.resolve(target), backup = null;
  const link = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (link && link.isSymbolicLink()) { if (!fs.existsSync(dir)) throw new Error(`${dir} is a link to a folder that does not exist`); dir = fs.realpathSync(dir); }
  if (fs.existsSync(dir)) {
    if (!fs.statSync(dir).isDirectory()) throw new Error(`${dir} exists and is not a folder`);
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
    const page = path.join(dir, 'index.html'), html = fs.readFileSync(page, 'utf8');
    if (!EXAMPLES_SCRIPT.test(html)) throw new Error('the template index.html has no <script src="examples.js"> line to remove');
    fs.writeFileSync(page, html.replace(EXAMPLES_SCRIPT, ''));
    const readme = path.join(dir, 'README.md'), md = fs.readFileSync(readme, 'utf8');
    const a = md.indexOf('Ships with twenty-one examples'), b = md.indexOf('## Files');
    if (a < 0 || b < a) throw new Error('the template README.md no longer has the examples section this script rewrites');
    const bullet = /^- `examples\.js` \+ `examples\.checks\.mjs`[\s\S]*?(?=^- )/m;
    if (!bullet.test(md)) throw new Error('the template README.md no longer has the examples.js bullet under "## Files"');
    fs.writeFileSync(readme, (md.slice(0, a) + 'This app was made without the worked examples: it holds only the models in `engine.js`.\n\n' + md.slice(b)).replace(bullet, ''));
  }
  return { dir, bare, backup, files: fs.readdirSync(dir).sort() };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const argv = process.argv.slice(2), target = argv.find(a => !a.startsWith('--'));
  if (!target) { console.error('usage: node scaffold.mjs <target-dir> [--bare] [--force]'); process.exit(2); }
  try {
    const r = scaffold(target, { bare: argv.includes('--bare'), force: argv.includes('--force') });
    console.log(`created ${r.dir}${r.bare ? ' (bare: no worked examples)' : ''}\n  ${r.files.join('  ')}`);
    if (r.backup) console.log(`  the files that were replaced are kept in ${r.backup}`);
    console.log(r.bare ? '  next: add a model to engine.js (README.md shows the entry), then: node validate.mjs' : '  next: node validate.mjs, then open index.html');
  } catch (e) { console.error('scaffold: ' + e.message); process.exit(1); }
}
