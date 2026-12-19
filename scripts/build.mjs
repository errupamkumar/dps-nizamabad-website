/**
 * Static site builder for The Delhi Public School Nizamabad.
 *
 * Zero dependencies. Composes pages from layouts + partials, bundles CSS,
 * copies JS/images/public files, writes sitemap.xml and checks every internal
 * link and asset reference. Output: /dist (deploy this folder).
 *
 * Template syntax (inside src/**.html):
 *   {{site.key}}            value from src/data/site.json (dot paths allowed)
 *   {{page.key}}            value from the page's <!--page {...} --> header
 *   {{root}}                relative prefix to the site root ("" or "/" for 404)
 *   {{> partial a="b"}}     include src/partials/partial.html; {{a}} inside it -> "b"
 *   {{icon:name}}           inline <svg><use> reference to the icon sprite
 *   {{nav}}                 primary navigation list with the active page marked
 *   {{asset:css/main.css}}  asset URL with a content-hash cache buster
 *   {{srcset:name-640.webp}} srcset of every width of that photo in assets/img
 *   {{modulepreload}}       preload links for the JS modules the page uses
 *   {{inlinecss}}           the whole stylesheet, so the first paint needs only the HTML
 *
 * For speed, the build also keeps only the icons each page uses, offers the AVIF
 * version of every photo that has one, and adds a content hash (?v=) to photo and
 * module URLs so vercel.json can cache them for a year.
 *
 * Usage: node scripts/build.mjs [--quiet]
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const quiet = process.argv.includes('--quiet');
const log = (...args) => { if (!quiet) console.log(...args); };

class BuildError extends Error {}

const read = (path) => readFileSync(path, 'utf8');
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function lookup(obj, path, context) {
  const value = path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
  if (value === undefined) throw new BuildError(`Unknown variable "${path}" in ${context}`);
  return value;
}

/* ---------- CSS bundling: inline local @import rules in order ---------- */
function bundleCss(file, seen = new Set()) {
  if (seen.has(file)) return '';
  seen.add(file);
  return read(file).replace(/@import\s+url\(["']?([^"')]+)["']?\)\s*;/g, (_, rel) => {
    const target = join(dirname(file), rel);
    if (!existsSync(target)) throw new BuildError(`CSS import not found: ${rel} (in ${relative(ROOT, file)})`);
    return `/* ${relative(SRC, target).replaceAll('\\', '/')} */\n${bundleCss(target, seen)}`;
  });
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

/* ---------- Templating ---------- */
function parsePage(file) {
  const raw = read(file);
  const match = raw.match(/^<!--page\s*([\s\S]*?)-->\s*/);
  if (!match) throw new BuildError(`${relative(ROOT, file)} is missing its <!--page {...} --> header`);
  let meta;
  try { meta = JSON.parse(match[1]); } catch (err) {
    throw new BuildError(`${relative(ROOT, file)} has an invalid page header: ${err.message}`);
  }
  return { meta, body: raw.slice(match[0].length) };
}

function parseArgs(argString = '') {
  const args = {};
  for (const [, key, value] of argString.matchAll(/([\w-]+)="([^"]*)"/g)) args[key] = value;
  return args;
}

function renderNav(site, active) {
  return site.nav
    .map(({ id, label, href }) => {
      const current = id === active ? ' aria-current="page"' : '';
      return `<li><a class="nav__link" href="{{root}}${href}"${current}>${label}</a></li>`;
    })
    .join('\n');
}

function render(template, ctx, depth = 0) {
  if (depth > 12) throw new BuildError(`Partial nesting too deep in ${ctx.source}`);

  // Partials first, so their own tokens are resolved in the same pass.
  let out = template.replace(/\{\{>\s*([\w-]+)([^}]*)\}\}/g, (_, name, argString) => {
    const file = join(SRC, 'partials', `${name}.html`);
    if (!existsSync(file)) throw new BuildError(`Partial "${name}" not found (used in ${ctx.source})`);
    const args = parseArgs(argString);
    const withArgs = read(file).replace(/\{\{([\w-]+)\}\}/g, (token, key) =>
      key in args ? args[key] : token,
    );
    return render(withArgs, { ...ctx, source: `partials/${name}.html` }, depth + 1);
  });

  out = out.replace(/\{\{nav\}\}/g, () => renderNav(ctx.site, ctx.page.nav));
  out = out.replace(/\{\{icon:([\w-]+)\}\}/g, (_, name) => {
    if (!ctx.icons.has(name)) throw new BuildError(`Unknown icon "${name}" in ${ctx.source}`);
    return `<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
  });
  out = out.replace(/\{\{asset:([^}]+)\}\}/g, (_, path) => {
    const version = ctx.assetHashes[path];
    if (!version) throw new BuildError(`Unknown asset "${path}" in ${ctx.source}`);
    return `${ctx.root}assets/${path}?v=${version}`;
  });
  out = out.replace(/\{\{srcset:([\w-]+)-\d+\.webp\}\}/g, (_, name) => {
    const widths = readdirSync(join(SRC, 'assets', 'img'))
      .map((file) => file.match(/^(.+)-(\d+)\.webp$/))
      .filter((m) => m && m[1] === name)
      .map((m) => Number(m[2]))
      .sort((a, b) => a - b);
    if (!widths.length) throw new BuildError(`No photo named "${name}" (used in ${ctx.source})`);
    return widths.map((w) => `${ctx.root}assets/img/${name}-${w}.webp ${w}w`).join(', ');
  });
  out = out.replace(/\{\{(site|page)\.([\w.]+)\}\}/g, (_, scope, path) =>
    String(lookup(scope === 'site' ? ctx.site : ctx.page, path, ctx.source)),
  );
  out = out.replace(/\{\{root\}\}/g, ctx.root);
  return out;
}

/* ---------- Speed: per-page icons, module preloads, versioned photo URLs ---------- */
function modulesUsed(html) {
  const names = [...html.matchAll(/\sdata-module="([^"]+)"/g)].flatMap(([, value]) => value.split(/\s+/));
  return [...new Set(names)];
}

/** Drops the sprite symbols that neither the page's HTML nor its JS modules mention. */
function trimSprite(html, moduleSources) {
  const script = modulesUsed(html).map((name) => moduleSources[name] ?? '').join('\n');
  return html.replace(/[ \t]*<symbol id="i-([\w-]+)"[\s\S]*?<\/symbol>\r?\n?/g, (symbol, name) =>
    html.includes(`"#i-${name}"`) || new RegExp(`['"]${name}['"]`).test(script) ? symbol : '',
  );
}

/** Wraps each WebP photo that also exists as AVIF, so browsers take the smaller file. */
function offerAvif(html, imageHashes) {
  return html.replace(/<img\b[^>]*>/g, (img) => {
    if (/\sdata-script-src\b/.test(img)) return img; // a <source> would override the src a script sets
    const srcset = (img.match(/\ssrcset="([^"]+)"/) ?? img.match(/\ssrc="([^"]+)"/))?.[1] ?? '';
    const files = [...srcset.matchAll(/assets\/img\/([\w-]+)\.webp/g)].map(([, name]) => `${name}.avif`);
    if (!files.length || !files.every((file) => imageHashes[file])) return img;
    const sizes = img.match(/\ssizes="[^"]+"/)?.[0] ?? '';
    return `<picture><source type="image/avif" srcset="${srcset.replaceAll('.webp', '.avif')}"${sizes}>${img}</picture>`;
  });
}

function versionImages(html, imageHashes) {
  return html.replace(/\s(?:src|srcset|href|data-full)="[^"]*assets\/img\/[^"]*"/g, (attribute) =>
    attribute.replace(/assets\/img\/([\w.-]+)/g, (url, file) => (imageHashes[file] ? `${url}?v=${imageHashes[file]}` : url)),
  );
}

/* ---------- Link checker ---------- */
function checkReferences(pages) {
  const problems = [];
  const ids = new Map(); // page -> Set(ids)
  for (const { outName, html } of pages) {
    ids.set(outName, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  for (const { outName, html } of pages) {
    const refs = [...html.matchAll(/\s(href|src|srcset|poster)="([^"]+)"/g)].flatMap(([, attr, value]) =>
      attr === 'srcset' ? value.split(',').map((part) => part.trim().split(/\s+/)[0]) : [value],
    );
    for (const ref of refs) {
      if (!ref || /^(https?:|mailto:|tel:|data:|javascript:)/.test(ref)) continue;
      const [pathPart, fragment] = ref.split('#');
      const cleanPath = pathPart.split('?')[0];
      if (!cleanPath) {
        if (fragment && !ids.get(outName).has(fragment)) problems.push(`${outName}: missing in-page anchor #${fragment}`);
        continue;
      }
      const target = join(DIST, cleanPath); // every page lives at the site root
      if (!existsSync(target)) { problems.push(`${outName}: broken reference "${ref}"`); continue; }
      const targetName = relative(DIST, target).replaceAll('\\', '/');
      if (fragment && ids.has(targetName) && !ids.get(targetName).has(fragment)) {
        problems.push(`${outName}: "${ref}" points to a missing anchor`);
      }
    }
    const duplicateIds = [...html.matchAll(/\sid="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((id, i, all) => all.indexOf(id) !== i);
    for (const id of new Set(duplicateIds)) problems.push(`${outName}: duplicate id "${id}"`);
  }
  return problems;
}

/* ---------- Build ---------- */
export function build() {
  const started = Date.now();
  const site = JSON.parse(read(join(SRC, 'data', 'site.json')));
  const sprite = read(join(SRC, 'assets', 'icons.svg'));
  const icons = new Set([...sprite.matchAll(/<symbol id="i-([\w-]+)"/g)].map((m) => m[1]));
  const layout = read(join(SRC, 'layouts', 'base.html'));

  rmSync(DIST, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  mkdirSync(join(DIST, 'assets', 'css'), { recursive: true });

  // Static files
  cpSync(join(ROOT, 'public'), DIST, { recursive: true });
  cpSync(join(SRC, 'assets', 'img'), join(DIST, 'assets', 'img'), { recursive: true });
  cpSync(join(SRC, 'assets', 'fonts'), join(DIST, 'assets', 'fonts'), { recursive: true });
  cpSync(join(SRC, 'assets', 'js'), join(DIST, 'assets', 'js'), { recursive: true });
  const imageHashes = Object.fromEntries(
    readdirSync(join(SRC, 'assets', 'img')).map((file) => [file, hash(readFileSync(join(SRC, 'assets', 'img', file)))]),
  );

  // CSS bundle
  const css = minifyCss(bundleCss(join(SRC, 'assets', 'css', 'main.css')));
  writeFileSync(join(DIST, 'assets', 'css', 'main.css'), css);

  // JS: main.js imports each module by its versioned URL
  const modulesDir = join(SRC, 'assets', 'js', 'modules');
  const moduleSources = Object.fromEntries(
    readdirSync(modulesDir).map((file) => [file.replace(/\.js$/, ''), read(join(modulesDir, file))]),
  );
  const mainJs = read(join(SRC, 'assets', 'js', 'main.js')).replace(
    /\.\/modules\/([\w-]+)\.js(?=')/g,
    (url, name) => `${url}?v=${hash(moduleSources[name])}`,
  );
  writeFileSync(join(DIST, 'assets', 'js', 'main.js'), mainJs);
  const assetHashes = { 'css/main.css': hash(css), 'js/main.js': hash(mainJs) };

  // Pages
  const pageFiles = readdirSync(join(SRC, 'pages')).filter((f) => f.endsWith('.html'));
  const pages = pageFiles.map((fileName) => {
    const { meta, body } = parsePage(join(SRC, 'pages', fileName));
    const page = { slug: fileName.replace(/\.html$/, ''), path: fileName === 'index.html' ? '' : fileName, ...meta };
    page.url = `${site.url}/${page.path}`;
    page.robots = page.noindex ? 'noindex, follow' : 'index, follow';
    const root = page.root ?? '';
    const ctx = { site, page, icons, assetHashes, root, source: `pages/${fileName}` };
    const content = render(body, ctx);
    const rendered = render(layout.replace('{{content}}', () => content).replace('{{sprite}}', () => sprite), {
      ...ctx,
      source: 'layouts/base.html',
    });
    const preloads = modulesUsed(rendered)
      .filter((name) => moduleSources[name])
      .map((name) => `<link rel="modulepreload" href="${root}assets/js/modules/${name}.js?v=${hash(moduleSources[name])}">`)
      .join('\n  ');
    const html = versionImages(offerAvif(trimSprite(rendered, moduleSources), imageHashes), imageHashes)
      .replace('{{modulepreload}}', () => preloads)
      .replace('{{inlinecss}}', () => css.replaceAll('../fonts/', `${root}assets/fonts/`));
    const leftover = html.match(/\{\{[^}]*\}\}/);
    if (leftover) throw new BuildError(`Unresolved token ${leftover[0]} in ${fileName}`);
    writeFileSync(join(DIST, fileName), html);
    return { outName: fileName, html, root, page };
  });

  // Sitemap
  const today = new Date().toISOString().slice(0, 10);
  const urls = pages
    .filter(({ page }) => !page.noindex)
    .map(({ page }) => `  <url><loc>${page.url}</loc><lastmod>${today}</lastmod><priority>${page.path ? '0.8' : '1.0'}</priority></url>`)
    .join('\n');
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);

  const problems = checkReferences(pages);
  if (problems.length) throw new BuildError(`Reference check failed:\n  - ${problems.join('\n  - ')}`);

  log(`Built ${pages.length} pages, ${icons.size} icons, CSS ${(css.length / 1024).toFixed(1)} KB in ${Date.now() - started} ms -> dist/`);
  return pages.map((p) => p.outName);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    build();
  } catch (err) {
    console.error(`\nBuild failed: ${err.message}\n`);
    if (!(err instanceof BuildError)) console.error(err.stack);
    process.exit(1);
  }
}
