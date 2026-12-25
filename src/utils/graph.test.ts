import { describe, expect, it } from 'vitest';
import { testGraph } from '@/test/fixtures';

describe('buildGraphIndex().resolve', () => {
  const graph = testGraph();

  it('prefers the longest matching alias', () => {
    expect(graph.resolve('POS VERO MARKET CENTAR SKOPJE')?.shop.id).toBe('vero2');
    expect(graph.resolve('Vero 12')?.shop.id).toBe('vero1');
  });

  it('inherits the category from the chain', () => {
    const hit = graph.resolve('vero market centar');
    expect(hit?.categoryId).toBe('groceries');
    expect(hit?.via).toBe('chain');
    expect(hit?.chain?.id).toBe('veroChain');
  });

  it('uses the shop’s own category first', () => {
    const hit = graph.resolve('Тинекс');
    expect(hit?.shop.id).toBe('tinex');
    expect(hit?.via).toBe('shop');
  });

  it('reports not-spending shops', () => {
    expect(graph.resolve('TRADING 212 LTD')?.notSpending).toBe(true);
    expect(graph.resolve('Tinex')?.notSpending).toBe(false);
  });

  it('returns null for unknown or empty text', () => {
    expect(graph.resolve('Unknown bakery')).toBeNull();
    expect(graph.resolve('')).toBeNull();
    expect(graph.resolve(undefined)).toBeNull();
  });
});
