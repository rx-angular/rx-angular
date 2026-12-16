import { inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

export interface Product {
  id: string;
  name: string;
  description: string;
  badge: string;
  color: string;
  price: number;
  rating: number;
  tags: string[];
}

export interface Rail {
  id: string;
  title: string;
  products: Product[];
}

const ADJECTIVES = ['Quiet', 'Bright', 'Sturdy', 'Light', 'Warm', 'Sharp'];
const NOUNS = ['Lamp', 'Chair', 'Kettle', 'Desk', 'Shelf', 'Rug', 'Clock'];
const BADGES = ['New', 'Sale', 'Popular', 'Limited'];
const TAGS = ['oak', 'steel', 'wool', 'recycled', 'handmade', 'compact'];
const TOPICS = ['Living room', 'Kitchen', 'Office', 'Bedroom', 'Garden'];

/**
 * Builds the same catalog on the server and in the browser, so the client
 * renders exactly what the server sent.
 */
export function createCatalog(rails: number, productsPerRail: number): Rail[] {
  return Array.from({ length: rails }, (_, r) => ({
    id: `rail-${r}`,
    title: `${TOPICS[r % TOPICS.length]} picks ${r + 1}`,
    products: Array.from({ length: productsPerRail }, (_, p) => {
      const seed = r * 31 + p * 7;
      return {
        id: `product-${r}-${p}`,
        name: `${ADJECTIVES[seed % ADJECTIVES.length]} ${NOUNS[seed % NOUNS.length]}`,
        description: `Item ${p + 1} of ${productsPerRail} in ${TOPICS[r % TOPICS.length].toLowerCase()}.`,
        badge: BADGES[seed % BADGES.length],
        color: `hsl(${(seed * 47) % 360} 55% 78%)`,
        price: 1900 + ((seed * 137) % 9000),
        rating: 3 + (seed % 3),
        tags: [0, 1, 2].map((t) => TAGS[(seed + t * 5) % TAGS.length]),
      };
    }),
  }));
}

/**
 * The page size and strategy come from the URL, which the server and the
 * browser both see: `?rails=40&products=24&strategy=low`.
 */
export function injectDemoParams() {
  const params = inject(ActivatedRoute).snapshot.queryParamMap;
  const int = (name: string, fallback: number) => {
    const value = Number.parseInt(params.get(name) ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    rails: createCatalog(int('rails', 30), int('products', 20)),
    strategy: params.get('strategy') ?? 'normal',
  };
}
