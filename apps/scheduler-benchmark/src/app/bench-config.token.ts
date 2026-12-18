import { InjectionToken } from '@angular/core';
import { BenchConfig } from './config';

export const BENCH_CONFIG = new InjectionToken<BenchConfig>('BENCH_CONFIG');
