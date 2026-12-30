export interface FriendLink {
  name: string;
  url: string;
  desc: string;
  badge: string;
}

export const SITE_LINKS: FriendLink[] = [
  {
    name: '汪多多是只猫 · 个人门面',
    url: 'https://echohaoran.top/',
    desc: 'EchoHaoRan 的个人主站与作品集门面，了解站长在做的独立产品、量化与 AI 项目。',
    badge: '主站',
  },
  {
    name: 'EchoBlog · 技术博客',
    url: 'https://blog.echohaoran.top/',
    desc: '站长撰写的 AI 实战教程、踩坑复盘与视频口播文案博客，和精选广场配套食用更佳。',
    badge: '博客',
  },
];

export const MEDIA_LINKS: FriendLink[] = [
  {
    name: '小红书 · AI 喵实验室',
    url: 'http://xhslink.com/m/8eqzBqQl4f',
    desc: 'AI 喵实验室小红书主页：AI 工具测评、提示词灵感和喵系日常更新。',
    badge: '小红书',
  },
  {
    name: '微信公众号 & QQ 群 · AI 喵实验室',
    url: 'https://echohaoran.top/',
    desc: '去主站扫码关注，或在微信公众号搜索「AI 喵实验室」；QQ 群二维码见主站联系区。',
    badge: '社群',
  },
  {
    name: 'GitHub · @echohaoran',
    url: 'https://github.com/echohaoran',
    desc: '开源仓库、EchoNote源码与日常代码提交主页。',
    badge: 'GitHub',
  },
  {
    name: 'Gitee · @echohaoran',
    url: 'https://gitee.com/echohaoran',
    desc: '国内代码托管镜像与开源项目仓库同步主页。',
    badge: 'Gitee',
  },
  {
    name: 'CNB · @echohaoran',
    url: 'https://cnb.cool/u/echohaoran',
    desc: 'CNB（cnb.cool）云原生代码托管平台上的个人主页与仓库。',
    badge: 'CNB',
  },
];

export const SAME_AS_URLS = [
  'https://echohaoran.top/',
  'https://blog.echohaoran.top/',
  'https://github.com/echohaoran',
  'https://gitee.com/echohaoran',
  'https://cnb.cool/u/echohaoran',
  'http://xhslink.com/m/8eqzBqQl4f',
];
