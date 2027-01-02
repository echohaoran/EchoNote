import type { Env } from '../../_lib/types';
import { onTrack } from '../../_lib/analytics';

export const onRequestPost: PagesFunction<Env> = onTrack;
