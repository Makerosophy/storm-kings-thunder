import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SIZES, localImagePath, rewriteImages, variantPath } from '../integrations/responsive-images.mjs';

test('variantPath always produces a WebP variant', () => {
	assert.equal(variantPath('images/sessions/001/a.webp', 480), 'images/sessions/001/a.w480.webp');
	assert.equal(variantPath('images/home/b.JPG', 800), 'images/home/b.w800.webp');
});

test('localImagePath accepts only local raster images under the base', () => {
	assert.equal(localImagePath('/images/sessions/001/a.webp', '/'), 'images/sessions/001/a.webp');
	assert.equal(localImagePath('/skt/images/x%20y.webp', '/skt'), 'images/x y.webp');
	assert.equal(localImagePath('/images/x.webp', '/skt'), null);
	assert.equal(localImagePath('https://example.com/images/x.webp', '/'), null);
	assert.equal(localImagePath('/_astro/x.webp', '/'), null);
	assert.equal(localImagePath('/images/x.svg', '/'), null);
	assert.equal(localImagePath('/images/x.w480.webp', '/'), null);
	assert.equal(localImagePath(undefined, '/'), null);
});

test('rewriteImages adds srcset and default sizes, keeping explicit sizes and existing srcset', async () => {
	const html = [
		'<img src="/images/a.webp" alt="A">',
		'<img src="/images/b.webp" sizes="10rem" alt="B" />',
		'<img src="/images/c.webp" srcset="/images/c.webp 1x">',
		'<img src="/elsewhere.webp">',
		'<img src="/images/a.webp" alt="A">',
	].join('\n');
	const lookup = async (src?: string) => (src?.startsWith('/images/') ? `${src} 100w` : null);
	const out = (await rewriteImages(html, lookup)).split('\n');
	assert.equal(out[0], `<img src="/images/a.webp" alt="A" srcset="/images/a.webp 100w" sizes="${DEFAULT_SIZES}">`);
	assert.equal(out[1], '<img src="/images/b.webp" sizes="10rem" alt="B" srcset="/images/b.webp 100w" />');
	assert.equal(out[2], '<img src="/images/c.webp" srcset="/images/c.webp 1x">');
	assert.equal(out[3], '<img src="/elsewhere.webp">');
	assert.equal(out[4], out[0]);
});
