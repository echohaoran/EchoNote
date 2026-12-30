import { bindToolLang } from './ui';

type MountFn = (root: HTMLElement) => void | (() => void);

export async function mountToolBySlug(slug: string, root: HTMLElement): Promise<() => void> {
  root.replaceChildren();
  const status = document.createElement('div');
  status.className = 'tl-status tl-status-info';
  status.textContent = document.documentElement.dataset.lang === 'en' ? 'Loading workbench…' : '正在载入交互工作台…';
  root.appendChild(status);

  let mountFn: MountFn | null = null;
  switch (slug) {
    case 'json-formatter': {
      const m = await import('./dev-encode');
      mountFn = m.mountJson;
      break;
    }
    case 'base-converter': {
      const m = await import('./dev-encode');
      mountFn = (r) => { m.mountBaseConverter(r); m.unicodeCodecBlock(r); };
      break;
    }
    case 'base64-encoder': {
      const m = await import('./dev-encode');
      mountFn = m.mountBase64;
      break;
    }
    case 'url-encoder': {
      const m = await import('./dev-encode');
      mountFn = m.mountUrlEncoder;
      break;
    }
    case 'regex-tester': {
      const m = await import('./dev-crypto');
      mountFn = m.mountRegexTester;
      break;
    }
    case 'jwt-decoder': {
      const m = await import('./dev-crypto');
      mountFn = m.mountJwtDecoder;
      break;
    }
    case 'uuid-generator': {
      const m = await import('./dev-crypto');
      mountFn = m.mountUuidGenerator;
      break;
    }
    case 'hash-generator': {
      const m = await import('./dev-crypto');
      mountFn = m.mountHashGenerator;
      break;
    }
    case 'timestamp-converter': {
      const m = await import('./text-time');
      mountFn = m.mountTimestampConverter;
      break;
    }
    case 'markdown-converter': {
      const m = await import('./text-time');
      mountFn = m.mountMarkdownConverter;
      break;
    }
    case 'text-diff': {
      const m = await import('./text-time');
      mountFn = m.mountTextDiff;
      break;
    }
    case 'case-converter': {
      const m = await import('./text-time');
      mountFn = m.mountCaseConverter;
      break;
    }
    case 'text-replace': {
      const m = await import('./text-time');
      mountFn = m.mountTextReplace;
      break;
    }
    case 'word-counter': {
      const m = await import('./text-time');
      mountFn = m.mountWordCounter;
      break;
    }
    case 'image-compressor': {
      const m = await import('./image-qr');
      mountFn = m.mountImageCompressor;
      break;
    }
    case 'image-converter': {
      const m = await import('./image-qr');
      mountFn = m.mountImageConverter;
      break;
    }
    case 'image-to-ico': {
      const m = await import('./image-qr');
      mountFn = m.mountImageToIco;
      break;
    }
    case 'qr-generator': {
      const m = await import('./image-qr');
      mountFn = m.mountQrGenerator;
      break;
    }
    case 'meme-generator': {
      const m = await import('./image-qr');
      mountFn = m.mountMemeGenerator;
      break;
    }
    case 'calculator': {
      const m = await import('./math-random');
      mountFn = m.mountCalculator;
      break;
    }
    case 'number-statistics': {
      const m = await import('./math-random');
      mountFn = m.mountNumberStatistics;
      break;
    }
    case 'random-generator': {
      const m = await import('./math-random');
      mountFn = m.mountRandomGenerator;
      break;
    }
    case 'lottery-draw': {
      const m = await import('./math-random');
      mountFn = m.mountLotteryDraw;
      break;
    }
  }

  if (!root.isConnected) return () => {};
  root.replaceChildren();
  let cleanup: void | (() => void) = undefined;
  if (mountFn) {
    cleanup = mountFn(root);
  } else {
    const err = document.createElement('div');
    err.className = 'tl-status tl-status-error';
    err.textContent = 'Tool workbench not found: ' + slug;
    root.appendChild(err);
  }
  const unbindLang = bindToolLang(root);
  return () => {
    unbindLang();
    if (typeof cleanup === 'function') cleanup();
  };
}
