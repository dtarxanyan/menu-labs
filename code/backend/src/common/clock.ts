import { Injectable } from '@nestjs/common';

/**
 * The current moment, for code whose answer depends on it — a category in its time window
 * now. A test sets the moment with `overrideProvider(Clock)` (nest-dev.md, The current
 * time).
 */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
