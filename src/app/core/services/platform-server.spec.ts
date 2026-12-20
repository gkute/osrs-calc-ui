import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ThemeService } from './theme.service';
import { PlayerStateService } from './player-state.service';
import { IconCacheService } from './icon-cache.service';
import { ImageService } from './image.service';
import { GrandExchangeService } from './grand-exchange.service';

describe('services on the server platform', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('ThemeService does not read or write localStorage', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem');
    const set = vi.spyOn(Storage.prototype, 'setItem');
    localStorage.setItem('osrs-theme', 'dark');
    set.mockClear();
    const service = TestBed.inject(ThemeService);
    service.setTheme('light');
    TestBed.tick();
    expect(service.theme()).toBe('light');
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it('PlayerStateService does not touch localStorage and still holds state', () => {
    localStorage.setItem('osrs-player-state', JSON.stringify({ playerName: 'stored' }));
    const get = vi.spyOn(Storage.prototype, 'getItem');
    const set = vi.spyOn(Storage.prototype, 'setItem');
    const remove = vi.spyOn(Storage.prototype, 'removeItem');
    set.mockClear();
    const service = TestBed.inject(PlayerStateService);
    service.setPlayer('Zezima', []);
    TestBed.tick();
    service.clear();
    expect(service.playerName()).toBe('');
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('IconCacheService does not open IndexedDB and is a no-op', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const service = TestBed.inject(IconCacheService);
    await service.set('item:1', 'data:x');
    expect(await service.get('item:1')).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it('ImageService returns empty results without HTTP', async () => {
    const http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(ImageService);
    expect(await service.getItemImage(1)).toBe('');
    expect((await service.getItemImagesBatch([1, 2])).size).toBe(0);
    expect(await service.getSkillIcon('Mining')).toBe('');
    http.expectNone(() => true);
  });

  it('GrandExchangeService returns empty prices without HTTP', async () => {
    const http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(GrandExchangeService);
    expect(await firstValueFrom(service.getPricesBatch([1, 2]))).toEqual({});
    expect(await firstValueFrom(service.getAllPrices())).toEqual({});
    expect(await firstValueFrom(service.getPrice(1))).toBe(0);
    http.expectNone(() => true);
  });
});
