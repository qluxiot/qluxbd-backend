import { createCache } from 'cache-manager';
import { AppCacheService } from './app-cache.service';

describe('AppCacheService', () => {
  let service: AppCacheService;

  beforeEach(() => {
    service = new AppCacheService(createCache({ ttl: 120_000 }));
  });

  it('caches factory results and returns cached values on subsequent calls', async () => {
    let calls = 0;
    const factory = async () => ({ count: ++calls });

    const first = await service.getOrSet('dashboard', 'summary:BD:5:owner=all', factory);
    const second = await service.getOrSet('dashboard', 'summary:BD:5:owner=all', factory);

    expect(first).toEqual({ count: 1 });
    expect(second).toEqual({ count: 1 });
    expect(calls).toBe(1);
  });

  it('keeps different user-scoped keys isolated', async () => {
    const bd5 = await service.getOrSet('projects', 'list:BD:5', async () => ['p-5']);
    const bd6 = await service.getOrSet('projects', 'list:BD:6', async () => ['p-6']);

    expect(bd5).toEqual(['p-5']);
    expect(bd6).toEqual(['p-6']);
  });

  it('invalidates only the specified namespaces and preserves unrelated ones', async () => {
    let projCalls = 0;
    let momCalls = 0;

    await service.getOrSet('projects', 'list:BD:5', async () => ++projCalls);
    await service.getOrSet('minutes', 'list:BD', async () => ++momCalls);

    await service.invalidate('projects', 'dashboard');

    const projAfter = await service.getOrSet('projects', 'list:BD:5', async () => ++projCalls);
    const momAfter = await service.getOrSet('minutes', 'list:BD', async () => ++momCalls);

    expect(projAfter).toBe(2);
    expect(momAfter).toBe(1);
  });
});
