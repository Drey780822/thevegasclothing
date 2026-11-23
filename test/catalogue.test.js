import test from 'node:test';
import assert from 'node:assert/strict';
import { categories, depositFor, seedProducts, slugify } from '../src/data.js';

test('the three permanent signature categories are present', () => {
  assert.deepEqual(categories.map((category) => category.id), ['avant-garde', 'graphic-street-wear', 'silhouette-couture']);
});

test('deposits are never higher than the product price', () => {
  seedProducts.forEach((product) => assert.ok(depositFor(product) <= product.price));
});

test('product slugs have a stable URL-safe shape', () => {
  assert.equal(slugify(' Linea / Corset Dress! '), 'linea-corset-dress');
});
