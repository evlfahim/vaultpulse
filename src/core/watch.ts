import { watch, type FSWatcher } from 'node:fs';
import path from 'node:path';
import { IncrementalScanner, type IncrementalScanResult } from './incremental';

export interface WatchOptions {
  debounceMs?: number;
  onChange: (result: IncrementalScanResult) => void | Promise<void>;
}

export interface WatchHandle {
  close: () => void;
  scan: () => Promise<IncrementalScanResult>;
}

/**
 * Watch a vault for markdown changes. Debounces filesystem events, then
 * re-scans with IncrementalScanner (only changed notes are re-parsed) and
 * invokes onChange with the result.
 */
export function watchVault(vaultPath: string, opts: WatchOptions): WatchHandle {
  const abs = path.resolve(vaultPath);
  const scanner = new IncrementalScanner(abs);
  const debounceMs = opts.debounceMs ?? 150;
  let timer: NodeJS.Timeout | null = null;
  let closed = false;

  const trigger = async () => {
    if (closed) return;
    try {
      const result = await scanner.scan();
      if (result.changed.length || result.added.length || result.removed.length) {
        await opts.onChange(result);
      }
    } catch (err) {
      // ignore transient fs errors during watch
      console.error('VaultPulse watch error:', err);
    }
  };

  const schedule = () => {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(trigger, debounceMs);
  };

  const watcher: FSWatcher = watch(abs, { recursive: true }, (_event, filename) => {
    if (filename && String(filename).includes('.vaultpulse')) return;
    schedule();
  });

  return {
    close: () => {
      closed = true;
      if (timer) clearTimeout(timer);
      watcher.close();
    },
    scan: () => scanner.scan(),
  };
}
