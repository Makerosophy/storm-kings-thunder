// Astro integration: after `astro build`, generates smaller WebP variants of
// every local image referenced by the HTML and adds `srcset`/`sizes`, so phones
// stop downloading 1600px artwork. Dev mode keeps serving the originals.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export const VARIANT_WIDTHS = [480, 800, 1200];
// Width of the reading column (see BlogPost.astro): full width on phones.
export const DEFAULT_SIZES = '(max-width: 720px) calc(100vw - 2rem), 43rem';
const RASTER = /\.(?:webp|png|jpe?g)$/i;

/** `images/a/b.webp` + 480 → `images/a/b.w480.webp` (variants are always WebP). */
export function variantPath(relPath, width) {
	return relPath.replace(RASTER, `.w${width}.webp`);
}

/** Maps an `<img src>` to a path relative to the build output, or null if not a local image. */
export function localImagePath(src, base) {
	if (!src || /^(?:[a-z]+:)?\/\//i.test(src) || src.startsWith('data:')) return null;
	const prefix = base.endsWith('/') ? base : `${base}/`;
	if (!src.startsWith(prefix)) return null;
	let rel = src.slice(prefix.length).split(/[?#]/)[0];
	try {
		rel = decodeURI(rel);
	} catch {
		return null;
	}
	if (!rel.startsWith('images/') || !RASTER.test(rel) || /\.w\d+\.webp$/.test(rel)) return null;
	return rel;
}

const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag)?.[1];

/**
 * Adds `srcset` (and a default `sizes`) to the `<img>` tags of an HTML document.
 * `lookup(src)` returns the srcset string for that image, or null to leave it alone.
 */
export async function rewriteImages(html, lookup) {
	const tags = html.match(/<img\b[^>]*>/gi) ?? [];
	const replacements = new Map();
	for (const tag of new Set(tags)) {
		if (attr(tag, 'srcset') !== undefined) continue;
		const srcset = await lookup(attr(tag, 'src'));
		if (!srcset) continue;
		const sizes = attr(tag, 'sizes') === undefined ? ` sizes="${DEFAULT_SIZES}"` : '';
		replacements.set(tag, tag.replace(/\s*\/?>$/, (end) => ` srcset="${srcset}"${sizes}${end}`));
	}
	return html.replace(/<img\b[^>]*>/gi, (tag) => replacements.get(tag) ?? tag);
}

async function listHtml(dir) {
	const entries = await fs.readdir(dir, { withFileTypes: true, recursive: true });
	return entries.filter((e) => e.isFile() && e.name.endsWith('.html')).map((e) => path.join(e.parentPath, e.name));
}

export default function responsiveImages({ widths = VARIANT_WIDTHS, quality = 78 } = {}) {
	let base = '/';
	let cacheDir;
	let publicDir;
	return {
		name: 'skt-responsive-images',
		hooks: {
			'astro:config:done': ({ config }) => {
				base = config.base;
				cacheDir = path.join(fileURLToPath(config.root), 'node_modules/.cache/skt-responsive-images');
				publicDir = fileURLToPath(config.publicDir);
			},
			'astro:build:done': async ({ dir, logger }) => {
				const outDir = fileURLToPath(dir);
				const known = new Map();
				let generated = 0;

				const srcsetFor = (rel) => {
					if (!known.has(rel)) known.set(rel, buildVariants(rel));
					return known.get(rel);
				};

				const buildVariants = async (rel) => {
					const original = path.join(outDir, rel);
					let stat;
					try {
						// Stat the source in public/: the copy in dist gets a new mtime at every build.
						stat = await fs.stat(path.join(publicDir, rel)).catch(() => fs.stat(original));
					} catch {
						return null;
					}
					const { width } = await sharp(original).metadata();
					const targets = widths.filter((w) => w < width);
					if (!width || targets.length === 0) return null;
					for (const w of targets) {
						const out = path.join(outDir, variantPath(rel, w));
						// Cache key: path, size and mtime of the original + target width.
						const cached = path.join(cacheDir, `${variantPath(rel, w)}.${stat.size}-${Math.trunc(stat.mtimeMs)}`);
						try {
							await fs.copyFile(cached, out);
						} catch {
							await fs.mkdir(path.dirname(cached), { recursive: true });
							await sharp(original).resize({ width: w }).webp({ quality }).toFile(cached);
							await fs.copyFile(cached, out);
							generated += 1;
						}
					}
					const url = (p) => encodeURI(`${base.replace(/\/?$/, '/')}${p}`);
					return [...targets.map((w) => `${url(variantPath(rel, w))} ${w}w`), `${url(rel)} ${width}w`].join(', ');
				};

				const pages = await listHtml(outDir);
				for (const page of pages) {
					const html = await fs.readFile(page, 'utf8');
					const next = await rewriteImages(html, (src) => {
						const rel = localImagePath(src, base);
						return rel ? srcsetFor(rel) : null;
					});
					if (next !== html) await fs.writeFile(page, next);
				}
				logger.info(`${known.size} immagini responsive, ${generated} varianti generate (le altre dalla cache).`);
			},
		},
	};
}
