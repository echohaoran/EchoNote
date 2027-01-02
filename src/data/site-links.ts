export interface FriendLink {
  name: string;
  url: string;
  desc: string;
  badge: string;
}

export const SITE_LINKS: FriendLink[] = [
  {
    name: 'EchoHome · 个人主页 / 数字专辑矩阵',
    url: 'https://echohaoran.top/',
    desc: 'EchoHome · 个人主页 / 数字专辑矩阵，了解 EchoHaoRan 的独立产品、数字专辑与 AI 项目。',
    badge: '主站',
  },
  {
    name: 'EchoBlog · 工程与 AI 实测技术博客',
    url: 'https://blog.echohaoran.top/',
    desc: 'EchoBlog · 工程与 AI 实测技术博客，与 EchoNote · AI 百科全书的词条配套阅读。',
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
