import type { Env } from '../../_lib/types';
import { onOverview } from '../../_lib/analytics';

export const onRequestGet: PagesFunction<Env> = onOverview;
