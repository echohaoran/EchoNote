export type ToolCategorySlug = 'development' | 'text' | 'image' | 'life' | 'productivity' | 'entertainment';

export interface ToolCategory {
  slug: ToolCategorySlug;
  zh: string;
  en: string;
  descZh: string;
  descEn: string;
  originSlug: string;
}

export interface ToolDefinition {
  slug: string;
  code: string;
  symbol: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  category: ToolCategorySlug;
  tags: string[];
  tagsEn: string[];
  featured?: boolean;
  originUrl: string | null;
  originNote?: string;
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  { slug: 'development', zh: '开发工具', en: 'Development', descZh: '编码解码、格式化、哈希、正则与转换', descEn: 'Encoding, formatting, hashing, regex & converters', originSlug: 'development' },
  { slug: 'text', zh: '文本处理', en: 'Text', descZh: 'Markdown、差异对比、大小写、替换与统计', descEn: 'Markdown, diff, case conversion, replace & stats', originSlug: 'text' },
  { slug: 'image', zh: '图像工具', en: 'Images', descZh: 'Canvas 本地图片压缩、格式转换与图标制作', descEn: 'Local Canvas image compression, conversion & icons', originSlug: 'image' },
  { slug: 'life', zh: '生活工具', en: 'Life', descZh: '二维码生成与图片解码、WiFi 码', descEn: 'QR code generator, decoder & WiFi codes', originSlug: 'life' },
  { slug: 'productivity', zh: '效率工具', en: 'Productivity', descZh: '科学计算器与数据统计分析', descEn: 'Scientific calculator & data statistics', originSlug: 'productivity' },
  { slug: 'entertainment', zh: '娱乐工具', en: 'Fun', descZh: '随机数、抽签与表情包制作', descEn: 'Random generators, lottery & meme maker', originSlug: 'entertainment' },
];

const O = 'https://tools.zpiss.com/tools/';

export const TOOLS: ToolDefinition[] = [
  {
    slug: 'json-formatter', code: 'T05', symbol: '{ }',
    nameZh: 'JSON 格式化', nameEn: 'JSON Formatter',
    descZh: '格式化、压缩、校验与转义 JSON，支持键排序与 TS 类型推导，密钥零外传。',
    descEn: 'Pretty-print, minify, validate & escape JSON with key sorting and TypeScript types. 100% local.',
    category: 'development', tags: ['json', '格式化', '验证'], tagsEn: ['json', 'formatter', 'validate'], featured: true,
    originUrl: O + 'json-formatter',
  },
  {
    slug: 'base-converter', code: 'T06', symbol: '0x',
    nameZh: '进制转换', nameEn: 'Base Converter',
    descZh: '2–36 任意进制互转，BigInt 超大整数无损精度，支持负数、小数与科学计数法。',
    descEn: 'Convert between base 2–36 with exact BigInt precision, negatives, fractions & scientific notation.',
    category: 'development', tags: ['进制转换', 'hex', '二进制', 'BigInt'], tagsEn: ['radix', 'hex', 'binary', 'bigint'], featured: true,
    originUrl: null, originNote: 'Echo 点名补充（tools.zpiss.com 原站未收录独立进制转换工具）',
  },
  {
    slug: 'base64-encoder', code: 'T07', symbol: '64',
    nameZh: 'Base64 编码', nameEn: 'Base64 Encoder',
    descZh: '文本与 Base64 互转，支持 URL 安全字符集、自动检测解码与 Hex 查看。',
    descEn: 'Encode/decode Base64 with URL-safe alphabet, auto-detect decoding and hex view.',
    category: 'development', tags: ['base64', '编码', '转换'], tagsEn: ['base64', 'encode', 'convert'], featured: true,
    originUrl: O + 'base64-encoder',
  },
  {
    slug: 'url-encoder', code: 'T08', symbol: '%',
    nameZh: 'URL 编码', nameEn: 'URL Encoder',
    descZh: 'URL 参数编码解码、表单模式与查询参数结构化解析。',
    descEn: 'URL component/full encoding, form-urlencoded mode and query parameter parser.',
    category: 'development', tags: ['url', '编码', '解码'], tagsEn: ['url', 'encode', 'decode'],
    originUrl: O + 'url-encoder',
  },
  {
    slug: 'regex-tester', code: 'T09', symbol: '.*',
    nameZh: '正则表达式测试', nameEn: 'Regex Tester',
    descZh: '实时正则匹配高亮、分组捕获、替换预览与常用正则速查。',
    descEn: 'Live regex matching with highlight, capture groups, replacement and presets.',
    category: 'development', tags: ['正则', '测试', '匹配'], tagsEn: ['regex', 'match', 'replace'], featured: true,
    originUrl: O + 'regex-tester',
  },
  {
    slug: 'jwt-decoder', code: 'T10', symbol: 'ey',
    nameZh: 'JWT 解码', nameEn: 'JWT Decoder',
    descZh: '解析 JWT Header / Payload / 签名与过期时间，本地 HMAC 验签与生成 Token。',
    descEn: 'Inspect JWT header/payload/expiry, verify & sign HS256/384/512 tokens locally.',
    category: 'development', tags: ['jwt', '解码', 'token'], tagsEn: ['jwt', 'decode', 'token'],
    originUrl: O + 'jwt-decoder',
  },
  {
    slug: 'uuid-generator', code: 'T11', symbol: 'id',
    nameZh: 'UUID 生成器', nameEn: 'UUID Generator',
    descZh: '生成 UUID v1 / v4 / v5 / Nil，批量导出与格式校验。',
    descEn: 'Generate UUID v1, v4, v5 & Nil in batches with validation.',
    category: 'development', tags: ['uuid', '生成', '标识符'], tagsEn: ['uuid', 'generator', 'id'],
    originUrl: O + 'uuid-generator',
  },
  {
    slug: 'hash-generator', code: 'T12', symbol: '#',
    nameZh: '哈希与加密', nameEn: 'Hash & Crypto',
    descZh: 'MD5 / SHA 全家族 / RIPEMD160 / HMAC / PBKDF2 哈希，文件校验与 AES 加解密。',
    descEn: 'MD5, SHA family, RIPEMD-160, HMAC, PBKDF2, file checksums and AES encryption.',
    category: 'development', tags: ['hash', 'md5', 'sha', 'aes'], tagsEn: ['hash', 'md5', 'sha', 'aes'],
    originUrl: O + 'hash-generator',
  },
  {
    slug: 'timestamp-converter', code: 'T13', symbol: 'ts',
    nameZh: '时间戳转换', nameEn: 'Timestamp Converter',
    descZh: 'Unix 秒/毫秒与日期互转、世界时钟、时间差与时间加减运算。',
    descEn: 'Unix timestamps ↔ dates, world clocks, time difference and arithmetic.',
    category: 'development', tags: ['时间戳', '日期', '时区'], tagsEn: ['timestamp', 'date', 'timezone'], featured: true,
    originUrl: O + 'timestamp-converter',
  },
  {
    slug: 'markdown-converter', code: 'T14', symbol: 'M↓',
    nameZh: 'Markdown 转换器', nameEn: 'Markdown Converter',
    descZh: 'Markdown 与普通文本/纯文本排版互转，支持安全 HTML 预览。',
    descEn: 'Convert Markdown to plain text (and back) with safe live HTML preview.',
    category: 'text', tags: ['markdown', '转换器', '文本'], tagsEn: ['markdown', 'converter', 'text'], featured: true,
    originUrl: O + 'markdown-converter',
  },
  {
    slug: 'text-diff', code: 'T15', symbol: '≠',
    nameZh: '文本差异对比', nameEn: 'Text Diff',
    descZh: '字符级、单词级、行级差异对比，并排/统一视图与相似度统计。',
    descEn: 'Character, word and line diff with side-by-side/unified views and stats.',
    category: 'text', tags: ['差异对比', '文本分析'], tagsEn: ['diff', 'compare'], featured: true,
    originUrl: O + 'text-diff',
  },
  {
    slug: 'case-converter', code: 'T16', symbol: 'Aa',
    nameZh: '大小写转换', nameEn: 'Case Converter',
    descZh: '10 种命名规范一键转换：camelCase、PascalCase、snake_case、kebab-case 等。',
    descEn: '10 case styles: camelCase, PascalCase, snake_case, kebab-case and more.',
    category: 'text', tags: ['大小写转换', '命名规范'], tagsEn: ['case', 'naming'], featured: true,
    originUrl: O + 'case-converter',
  },
  {
    slug: 'text-replace', code: 'T17', symbol: '⇄',
    nameZh: '文本替换', nameEn: 'Text Replace',
    descZh: '支持正则与批量查找替换，内置多余空格/空行/换行符一键清理。',
    descEn: 'Find & replace with regex plus one-click whitespace and line cleanup presets.',
    category: 'text', tags: ['文本替换', '正则'], tagsEn: ['replace', 'regex'], featured: true,
    originUrl: O + 'text-replace',
  },
  {
    slug: 'word-counter', code: 'T18', symbol: '≡',
    nameZh: '字数统计', nameEn: 'Word Counter',
    descZh: '中英混排字数、字符、词数、段落、阅读时长与词频分析。',
    descEn: 'Character, word, line & paragraph counts for CJK/English plus keyword frequency.',
    category: 'text', tags: ['字数统计', '文本分析'], tagsEn: ['word count', 'statistics'], featured: true,
    originUrl: O + 'word-counter',
  },
  {
    slug: 'image-compressor', code: 'T19', symbol: '▣',
    nameZh: '图片压缩', nameEn: 'Image Compressor',
    descZh: '浏览器本地压缩图片，批量处理、预设档位、前后体积对比与打包下载。',
    descEn: 'Compress images locally with presets, size savings and batch download.',
    category: 'image', tags: ['图片压缩', '批量处理'], tagsEn: ['compress', 'image'], featured: true,
    originUrl: O + 'image-compressor',
  },
  {
    slug: 'image-converter', code: 'T20', symbol: '◫',
    nameZh: '图片格式转换', nameEn: 'Image Converter',
    descZh: 'PNG / JPEG / WebP 批量互转，自定义质量、尺寸缩放与背景填充。',
    descEn: 'Convert images between PNG, JPEG and WebP with quality and resize controls.',
    category: 'image', tags: ['格式转换', '图片'], tagsEn: ['convert', 'image'], featured: true,
    originUrl: O + 'image-converter',
  },
  {
    slug: 'image-to-ico', code: 'T21', symbol: '▪',
    nameZh: '图片转 ICO', nameEn: 'Image to ICO',
    descZh: '把 PNG/JPG 生成多尺寸合一的标准 ICO 图标（16/32/48/64/128/256px）。',
    descEn: 'Build multi-resolution ICO favicons (16–256px) natively in the browser.',
    category: 'image', tags: ['ICO', '图标', '转换'], tagsEn: ['ico', 'favicon'], featured: true,
    originUrl: O + 'image-to-ico',
    originNote: '原站该页面因 ./types/bmp 打包错误直接返回 500，本站用纯前端算法完整修复实现',
  },
  {
    slug: 'qr-generator', code: 'T22', symbol: '▦',
    nameZh: '二维码生成器', nameEn: 'QR Generator',
    descZh: '生成文本、网址与 WiFi 二维码（自定义尺寸/颜色/容错率），支持上传图片本地解码。',
    descEn: 'Create text/URL/WiFi QR codes and decode QR images locally (no camera/upload required).',
    category: 'life', tags: ['二维码', 'WiFi', '解码'], tagsEn: ['qr', 'wifi', 'decode'], featured: true,
    originUrl: O + 'qr-generator',
  },
  {
    slug: 'calculator', code: 'T23', symbol: '+',
    nameZh: '科学计算器', nameEn: 'Calculator',
    descZh: '标准/科学双模式计算器与表达式求值（sin/cos/log/阶乘/幂），零 eval 安全解析。',
    descEn: 'Standard & scientific calculator with safe expression parser (no eval), memory and history.',
    category: 'productivity', tags: ['计算器', '科学计算', '数学'], tagsEn: ['calculator', 'math'], featured: true,
    originUrl: O + 'calculator',
  },
  {
    slug: 'number-statistics', code: 'T24', symbol: 'Σ',
    nameZh: '数字统计', nameEn: 'Number Statistics',
    descZh: '均值/中位数/方差/四分位/标准差等 18 项统计指标与直方图可视化。',
    descEn: '18 descriptive statistics metrics with histogram and data import/export.',
    category: 'productivity', tags: ['统计', '数据分析'], tagsEn: ['statistics', 'data'], featured: true,
    originUrl: O + 'number-statistics',
  },
  {
    slug: 'random-generator', code: 'T25', symbol: '⚄',
    nameZh: '随机数生成', nameEn: 'Random Generator',
    descZh: '加密级随机数、不重复抽样、随机字符串/密码与随机颜色生成。',
    descEn: 'Cryptographically secure random numbers, strings/passwords and colors.',
    category: 'entertainment', tags: ['随机', '密码', '颜色'], tagsEn: ['random', 'password', 'color'], featured: true,
    originUrl: O + 'random-generator',
  },
  {
    slug: 'lottery-draw', code: 'T26', symbol: '☘',
    nameZh: '抽签工具', nameEn: 'Lottery Draw',
    descZh: '随机点名/抽奖：支持单次、不放回多抽、排除已中选项与历史记录。',
    descEn: 'Random picker for names or prizes with non-repeating draws and history.',
    category: 'entertainment', tags: ['抽签', '抽奖'], tagsEn: ['lottery', 'draw'],
    originUrl: O + 'lottery-draw',
  },
  {
    slug: 'meme-generator', code: 'T27', symbol: '☺',
    nameZh: '表情包生成', nameEn: 'Meme Generator',
    descZh: '上传本地图片添加上下文字、描边与字号调节，一键导出 PNG。',
    descEn: 'Add top/bottom captions to images with outline, size controls and PNG export.',
    category: 'entertainment', tags: ['表情包', '图片'], tagsEn: ['meme', 'image'],
    originUrl: O + 'meme-generator',
  },
];

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function getCategoryBySlug(slug: string): ToolCategory | undefined {
  return TOOL_CATEGORIES.find((c) => c.slug === slug);
}
