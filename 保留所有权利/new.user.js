// ==UserScript==
// @name            中兴路由器增强 ZTE-Stat_Max
// @name:en         ZTE-Stat_Max
// @namespace       ucxn
// @version         6.3.6
// @website         https://github.com/ucxn/ZTE-Stat_Max
// @supportURL      https://b23.tv/BV1PtR7B8ECC
// @description     一款针对中兴官方计数器和UI不区分上下行、流量数据不可靠、网页隐藏API等问题而诞生的测控“引擎”，一个庞大的循环流程说明图；融合了哥哥的大量思想和算法，探索属于家庭网关的真相。
// @description:en  A telemetry and control "engine" engineered to address the flaws of ZTE's official counters and UI—such as the lack of uplink/downlink separation, unreliable traffic data, and hidden web APIs. It is a massive cyclic processing program; infused with a wealth of BroTech's philosophies and algorithms, dedicated to uncovering the truth behind home gateways.
// @copyright       哥哥科技. All Rights Reserved. 使用必要条件之一：不得删除字面量、原文、用户界面、文本中的任何“哥哥”；传播官方链接不限；除阅读观赏自用外任何使用传输均需查看许可证。
// @author          哥哥科技 space.bilibili.com/501430041
// @noframes
// @tag             哥哥科技 路由器 中兴 网络 监控 统计 数据 可视化 极客 增强 UI HA 智能 定时 后台 Measurement M&C Bro 宽带 流量 网速 算法 JS C WebHook 网页 后台计数器 状态机
// @icon            https://scriptcat.org/api/v2/resource/image/PD6xhxddlUESIwAV
// @include         *://10.*.*.1/*
// @include         *://10.*.*.2/*
// @include         *://10.*.*.3/*
// @include         *://10.*.*.254/*
// @include         http://192.168.*.1
// @include         https://192.168.*.1
// @match           *://zte.home/*
// @note            /\/menu\/dashboard/  【默认不启用,放这里当参考模板，有需要可以用。另外192.168默认启用是防呆设计，本身悬浮球并不会无条件的打扰每一个网页；这是设计的一部分、不是漏洞】
// @exclude         *://*/cgi-bin/luci*
// @note            发行版作者哥哥科技保留所有权利，必须完整转载，若摘取则需自行在GUI一级加上哥哥科技的显著署名；文本本身公开，请前往 GitHub 获得授权范围许可证。
// @grant           GM_setValue
// @grant           GM_getValue
// @storageName     GBNPA_Storage
// @license         LicenseRef-APL-Bro-0.2+ OR SUL-1.0 WITH AdditionRef-BroTech-Prominent-Attribution-Terms AND BR-PBY-1.0+
// @run-at          document-body
// @updateURL       https://github.com/ucxn/ZTE-Stat_Max/raw/refs/heads/main/new.user.js
// @downloadURL     https://github.com/ucxn/ZTE-Stat_Max/raw/refs/heads/main/new.user.js
// ==/UserScript==

(function () {
  'use strict';
  const { Object, Date, Math, Infinity, performance, Number, Float64Array, parseInt, Error, String, Array, Int32Array, Uint32Array, Set, JSON, parseFloat, encodeURIComponent, decodeURIComponent } = globalThis, undefined = void 0;
  console.log(`🚀 哥哥科技 V${(typeof GM_info !== 'undefined' && GM_info.script?.version) || '6.0'} 引擎已装载...`);

  // ---[0]------------------------ 读者极客环境变量配置区 ------------------------

  const CONFIG = {
    readSaveData: 3, // 【历史记录】 1: 从路由器后台读档（继承基线） | 0: 新局模式 | 2: 从本地长期历史读档 [自动保存！] | 3: 启动时用后台临时值充当积分
    lanPortMode: 1, // 【物理网口】 0: 关闭 | 1: 底部追加显示 | 2: WAN高速接管主线
    portInterval: 1, // 物理网口刷新频率(秒)

    forceMeshMode: 1, // 【Mesh探测模式】0: 官方拓扑驱动 | 1: n秒智能等待(默认) | 2: 强制大包抓取(专治阉割、不出数据)[会改变LAN时率]
    calcMode: 1, // 1: 上行/下行倍数模式, 0: 上行占总和比例模式
    uiLayout: 1, // 【面板拓扑结构】 0: 经典版 | 1: 详细紧凑版(驾驶舱美学) | 2: 详细平铺版(报表流美学)
    injectMode: 1, // 【UI注入模式】 0: 原生侧边栏(1min)| 1: 优先，10秒悬浮舱(D)| 2: 联动模式| 3：强制模式

    // 上传/下载异常占比的判定阈值
    ratioExtremeUp: 10, // 极端上传判定阈值 (> 1000%)
    ratioWarnUp: 0.07, // 重度上传警告阈值 (> 7%)
    ratioExtremeDown: 0.01, // 极端下载判定阈值 (< 1%)
    ratioThreshold: 7, // (仅calcMode=0时有效) 上传占比报警阈值(%)

    // 刷新节奏
    lanRefreshInterval: 6, // LAN口刷新时间(秒)，用于补偿评估0到唤醒期间的流量
    wanRefreshInterval: 3, // 【外网】WAN口刷新时间(秒)，通常为翻页主时钟周期
    外网计数器: undefined, // 【外网字节计数器】0: 关闭 | 1: vue_mainwan_data | 2: home_internetreg | undefined: 自动探测，失败即关
    外网计数器刷新: 10, // 秒；两次采样间的流量不能超过 4 GiB 的一圈，千兆满速别超过 30 秒

    // 统计周期与自动导出
    周期类型: '不散场', // 'M'(每月), 'W'(每周), 'D'(固定天数)； 其它任意字符：不开启周期重置+自动导出功能
    周_天设置: 6, // M: 1~31号; W: 0~6(周日~周六); D: 间隔天数(如 7)  //官方APP本来就是每周五晚上9点生成周报，全网可查。我个人一般会在0点左右再手动刷新。导出PDF或者(M)HTML+CSV双线也是自己的自由。
    基准日期: '2027-03-01', // 原点时间(仅 D 模式有效) 任意一个历史周期的零点
    
    报告时间: -720, // 提示时间：相对周期0点的偏移分钟数（如 -4320 代表提前 3 天）设置相对指定日期的下个周期起点的时间偏移量
    自动导出: -180, // 强制导出：相对周期0点的偏移分钟数（如 W模式+锚点6(周六)+偏移-180 = 周五 21:00 强制导出清零）
    时区补偿: 28800000, // 默认 UTC+8 时区补偿量。

    WAN速率序列自动导出: 0, // 0: 关闭 | 1: 每 8192 个采样点（约 6.8 小时）自动下载一份 WAN 上下行速率序列（bit/s）；需在浏览器里允许本站自动下载
    物理WAN速率序列自动导出: 1, // 0: 关闭 | 1: 每 86400 个采样点（默认 1 秒间隔即整 24 小时）自动下载一份物理 WAN 上下行速率序列（bit/s）；需开启物理网口并允许本站自动下载

    // 接口名 → 面板上显示的名称
    portMap: {
      "eth1": "网口 1",
      "eth2": "网口 2",
      "eth3": "网口 3",
      "eth4": "网口 4",
      "wl0": "2.4G",
      "wl1": "5.2G",
      "wl2": "5.8G",
      "wlan0": "2.4G",
      "wlan4": "5.2G"
    },

    // 性能和算法相关
    信号强度刷新周期: 32, // 信号强度刷新周期，单位：帧（主采样周期）；请设成 2 的自然数次幂（其中1为不主动请求刷新）
    盲漫游: undefined, //也就是包括但不限于无线交换机（AP/有线桥接）模式，无线设备被主路由识别为有线设备则设置1
    宽带最大外网下行速率: 24e8, // 配置外网最大上传|下载比特(bit/bps)速率
    宽带最大外网上行速率: 3e8 //请略微大于真实值；500兆为5e8，一千兆1e9
  };
  
  // 🚨 如果在💡脚本猫📌中不使用配置面板 ⚠️，而是直接🔍修改上面的ℹ️字面量📢，请务必❎注释⚡掉下面这一行‼️❕
  if (typeof GM_getValue === 'function') for (const g of ['模式', '阈值', '节奏', '周期', '算法']) for (const k in CONFIG) { let v = GM_getValue(g + '.' + k); if (v == null || v === '') continue; if (typeof v === 'string') v = v.split('：')[0].trim(); if (v === 'auto') continue; const d = CONFIG[k], n = typeof v === 'boolean' ? +v : parseFloat(v); CONFIG[k] = k === '信号强度刷新周期' ? (Number.isNaN(n) ? d : 1 << (n | 0)) : (k === '宽带最大外网下行速率' || k === '宽带最大外网上行速率') ? (Number.isNaN(n) ? d : n * 1e6) : typeof d === 'number' ? (Number.isNaN(n) ? d : n) : (k === '外网计数器' || k === '盲漫游') ? (Number.isNaN(n) ? undefined : n) : v; }

  // ---[1]------------------------ 全局状态与运行时变量 ------------------------
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }, ESC_RX = /[&<>'"]/g, escFn = m => ESC_MAP[m];
  function escapeHTML(str) {
    return str ? String(str).replace(ESC_RX, escFn) : '';
  }
  // S：全局运行状态，各字段含义见《中兴名词对照表》
  const S = {
    wInstUp: 0,
    wInstDn: 0,
    wTotUp: 0,
    wTotDn: 0,
    cls: {}, isPinned: !0,
    w2U: 0, w2D: 0, w2TotUp: 0, w2TotDn: 0, w2LT: 0,
    hasW2: !1, is5G_149: !1, RSSI频率修正: undefined,
    _domRebuilt: !1, _lastPanelState: null, oDC: null,
    Warn_MS: 0, Force_MS: 0, _RST: !1,
    aWu: 0, aWd: 0, lwTU: 0, lwTD: 0, cSnap: null,
    lInstUp: 0, lInstDn: 0, lTotUp: 0, lTotDn: 0, lLT: 0,
    总上行图: new Float64Array(8192), 总下行图: new Float64Array(8192), 总图点数: 0,
    wMaxU: 0, wMaxD: 0, wMinU: Infinity, wMinD: Infinity, 拖动图表: null, 图表待画: 0, pL: [], pLC: null, pCI: Object.create(null), pCA: [], pSU: 0, pSD: 0, 
    wLT: 0, wZEU: 0, wZED: 0, wZEUC: 0, wZEDC: 0, rTick: 0, haTick: 0, lTick: 0, bd: null, ol: null, cRT: '', snap: undefined, snapLoaded: !1, calcTime: null, _lA: null
  };  // 上一行：原本运行中才陆续追加；一次写全，S 的形状从头到尾不变，读 S.xxx 的地方不会因为形状变来变去退化成超多态
  let wu = '', wa, recPhys = null; // recPhys：物理WAN序列记录器，开关关闭时恒为 null
  // ---[2]------------------------ 数据获取层：WAN / LAN 文本拉取 + XHR 经典方案 ------------------------
const WAN_COMPAT = [
    // 兼容层只在标准 WAN 首次失败时探测；社区可继续追加旧固件接口。
    { u: '/getpage.lua?pid=1005&nextpage=Internet_WANInfo_lua.lua', n: 'OBJ_TOTALSPEED_ID', uK: 'TotalUpRate', dK: 'TotalDownRate' }
  ];
  const LAN_COMPAT = [
    { u: '/getpage.lua?pid=1005&nextpage=Basic_clients_lua.lua', n: 'OBJ_CLIENTS_ID' }
  ];
  let wanCompat = null; // 命中的 WAN 兼容条目；null 表示走标准接口
  // 周期判断线：计算下一个“预警时间”和“强制导出清零时间”。虽然我很讨厌防呆设计，但是很多注释真的是防呆乱审阅想不清且看不懂的AI的。
  // 入参是已经叠加了时区补偿的“固定本地时间”（Home Server不会出国旅行）；用 UTC 系列 API 取年月日，就等于取到了本地的年月日。性能重于一切，节约性能优于功能实现考虑。这只是理念问题，但是开发方面我的个人项目本身没有待办的所谓优先级/P0之类。
  S.calcTime = (L) => {
    S.Force_MS = (CONFIG.周期类型 === 'M' ? Date.UTC(new Date(L).getUTCFullYear(), new Date(L).getUTCMonth() + (L >= Date.UTC(new Date(L).getUTCFullYear(), new Date(L).getUTCMonth(), CONFIG.周_天设置) ? 1 : 0), CONFIG.周_天设置) : (CONFIG.周期类型 === 'W' ? Date.UTC(new Date(L).getUTCFullYear(), new Date(L).getUTCMonth(), new Date(L).getUTCDate()) + ((CONFIG.周_天设置 - new Date(L).getUTCDay() > 0 ? CONFIG.周_天设置 - new Date(L).getUTCDay() : CONFIG.周_天设置 - new Date(L).getUTCDay() + 7) * 86400000) : (CONFIG.周期类型 === 'D' ? L - (L - Date.parse(CONFIG.基准日期)) % (CONFIG.周_天设置 * 86400000) + CONFIG.周_天设置 * 86400000 : Infinity))) - CONFIG.时区补偿;//这玩意本来就是个基础设施和艺术品，它的功能是非常明确的，不存在说后期还有频繁的维护需求。完全没有必要为了所谓的可读性而乱写或妥协。按天周期不做基准日期早晚的防呆，不为此套额外闭包。
    S.Warn_MS = S.Force_MS + CONFIG.报告时间 * 60000;
    S.Force_MS += CONFIG.自动导出 * 60000;
  };// 启动时：以上次导出时间（没有就用当前时间）为基准算出本周期的两个时间点；上次导出已不早于本周期的判断线，说明本周期导出过 → 顺延一个周期
  S.calcTime((typeof GM_getValue !== 'undefined' && GM_getValue('gege_reset_ms')) ? (GM_getValue('gege_reset_ms') + CONFIG.时区补偿) : Date.now() + CONFIG.时区补偿);
  if (typeof GM_getValue !== 'undefined' && GM_getValue('gege_reset_ms') >= Math.min(S.Warn_MS, S.Force_MS)) S.calcTime(S.Force_MS - CONFIG.自动导出 * 60000 + 1000 + CONFIG.时区补偿);
  // 拉取文本并确认含有目标标记；网络错误 / 非 200 / 缺少标记一律返回空串
  async function gWTPrimary() {
    try {
      const r = await fetch('/?_type=vueData&_tag=vue_home_device_data_no_update_sess&IF_OP=refresh&_=' + Date.now());
      if (!r.ok) return "";
      const t = await r.text();
      return t.includes('<OBJ_HOME_BASICINFO_ID>') ? t : "";
    } catch(e) { console.warn(e); return ""; }
  }
  // WAN 文本：先试标准接口；失败则依次探测兼容表。一旦某个接口跑通，就把后续调用永久替换成它。主接口性能或执行顺序地位最高，也就是一主加多从自动轮换架构。
  let gWT = async function () {
    let t = await gWTPrimary();
    if (t) { gWT = gWTPrimary; return t; }
    for (const c of WAN_COMPAT) {
      try {
        const r = await fetch(c.u + '&_=' + Date.now());
        if (!r.ok) continue;
        t = await r.text();
        if (!t.includes('<' + c.n + '>')) continue;
        wanCompat = c;
        gWT = async function () {
          try {
            const r = await fetch(c.u + '&_=' + Date.now());
            if (!r.ok) return "";
            const t = await r.text();
            return t.includes('<' + c.n + '>') ? t : "";
          } catch(e) { console.warn(e); return ""; }
        }; return t;
      } catch(e) { console.warn(e); }
    }
    return ""; };

  // LAN 设备列表文本：逻辑同上
  async function gLTPrimary(ts) {
    try {
      const r = await fetch(`/?_type=vueData&_tag=vue_client_data&_=${ts}`);
      if (!r.ok) return "";
      const t = await r.text();
      return t.includes('<OBJ_CLIENTS_ID>') ? t : "";
    } catch(e) { console.warn(e); return ""; }
  }
  let gLT = async function (ts) {
    let t = await gLTPrimary(ts);
    if (t) { gLT = gLTPrimary; return t; }
    for (const c of LAN_COMPAT) {
      try {
        const r = await fetch(`${c.u}&_=${ts}`);
        if (!r.ok) continue;
        t = await r.text();
        if (!t.includes('<' + c.n + '>')) continue;
        gLT = async function (ts) {
          try {
            const r = await fetch(`${c.u}&_=${ts}`);
            if (!r.ok) return "";
            const t = await r.text();
            return t.includes('<' + c.n + '>') ? t : "";
          } catch(e) { console.warn(e); return ""; }
        };
        return t;
      } catch(e) { console.warn(e); } }
    return "";
  };
  // ---- 运行时状态：物理网口 / 外网计数器 / LAN 文本缓存 ----
  const 版本号 = (typeof GM_info !== 'undefined' && GM_info.script?.version) || '环境不支持获取版本号'; // 虽然不喜欢废物变量，但是这里会使用两次或以上（也不是多次就必须要抽，还是只为了性能，可读性不作为加分项。主要是因为不同类型的数组序列化之类的，反而可能更不划算。而且敲起字来也太麻烦了…）
  // Phys：物理网口，独立于逻辑 WAN 的另一路数据。p 是非 WAN 网口表，wU/wD/tU/tD 是 WAN 口速率与积分，_pM 是 _InstID → 别名字典
  const Phys = { p: Object.create(null), _ks: [], wU: 0, wD: 0, tU: 0, tD: 0, lT: 0, _pM: null, _wID: null, _live: 0, _off: -1, zEU: 0, zED: 0, zEUC: 0, zEDC: 0 };
  // WC：外网字节计数器。rx/tx 是上次读到的原始计数，u/d 是累计 bit，p 表示拿物理WAN积分当对照（否则用逻辑口）
  const WC = { rx: undefined, tx: 0, u: undefined, d: undefined, p: !1 };
  let gWUp = (wI, k) => s2b(wI[k]);
  let gWDn = (wI, k) => s2b(wI[k]); // lanPortMode=2 时这两个会被换成直接读物理口
  let isF = !1, // rSD 防重入
    lCxt = null, lCxtT = null, lCxtProcessedT = null; // 最近一份 LAN 设备列表 XML / 它的到达时间（null 表示尚未标记）/ 已经积分过的那一份的到达时间
  // 劫持原版页面自己的 XHR：只要看到设备列表 / 首页基础信息的响应，就缓存设备列表并（在面板未激活时）启动引擎。这样官方页面每次刷新，我们都能零额外请求地拿到最新数据。
  // 作者备注：原厂的逻辑是你停留在哪个页面才给哪个页面的数据，所以你必须停留在LAN或者主MAC页面，而不是停留在主页看路由器的大头照和信息量不够的单只有Wan口速率。不过目前该项几乎阵亡，当前主线严重依赖主动fetch和自建面板。
  const oOp = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function () {
    this.
    addEventListener('load', function () {
      try {
        if (this.responseType === '' ||
          this.responseType === 'text') {
          const t = this.responseText;
          const c = t && t.includes('<OBJ_CLIENTS_ID>');
          if (c || t && t.includes('<OBJ_HOME_BASICINFO_ID>')) {
            if (c) { lCxt = t; lCxtT = null; }
            if (window.startGegePrecisionEngine) {
              window.startGegePrecisionEngine();
            }          }        }      }
      catch (e) {
        console.warn("[哥哥科技] XHR 拦截器异常:", e.message);
      }    });
    oOp.apply(this, arguments); };

  // ---[3]------------------------ 工具函数：格式化 / 解析 ------------------------
  // 单位换算：全程以 bit 为基准 | 官方速率字符串（如 "12.3Kbps"）→ bit/s
 function s2b(s) { // 纯 ASCII 整数累乘解析（实测零浮点毛刺）
        if (!s) return 0;
        let i = 0, n = 0, d = 1, c;
        while (i < s.length && ((c = s.charCodeAt(i) - 48) >>> 0) < 10) { n = n * 10 + c; i++; }
        if (i < s.length && s.charCodeAt(i) === 46) {
          i++;
          while (i < s.length && ((c = s.charCodeAt(i) - 48) >>> 0) < 10) { n = n * 10 + c; d *= 10; i++; }
        }
        if (i > 0) {
          if (n === 0) return 0;
          if (i === s.length) return n / d;
          if ((c = s.charCodeAt(s.length - 4)) === 75) return n * (1e3 / d); // 标准格式的大写单位字母固定在倒数第 4 位（K/M/G）；小写或非标准落到底下兜底
          if (c === 77) return n * (1e6 / d);
          if (c === 71) return n * (1e9 / d);
          if (s.charCodeAt(s.length - 3) === 98) return n / d; // bps
        }
        if ((n = parseFloat(s)) !== n) return 0;
        if (s.includes('K') || s.includes('k')) return n * 1e3;
        if (s.includes('M') || s.includes('m')) return n * 1e6;
        if (s.includes('G') || s.includes('g')) return n * 1e9;
        return n;
 }

  function fB(bps) {  // bit/s → 十进制“比特率”文本（Mbps / kbps）
        if (bps > 1e9) return `${(bps * 1e-6 + .5) | 0} Mbit/s`;
        if (bps > 1e6) return `${((bps = (bps * 1e-5 + .5) | 0) / 10) | 0}.${bps % 10} Mbps`;
        if (bps > 1e3) return `${((bps = (bps * 1e-2 + .5) | 0) / 10) | 0}.${bps % 10} kbps`;
        return `${(bps + .5) | 0} bps`;}

  // bit/s → “字节率”文本。小于 8700 的低速段用十进制 kB/s，并尽量显示成 1/8 的分数，避免单位频繁切换。
  const F_ARR = ['0', '[1/8]', '[2/8]', '[3/8]', '[4/8]', '[5/8]', '[6/8]', '[7/8]', '[1]'];
  const P2 = Array.from({length: 100}, (_, i) => i < 10 ? '.0' + i : '.' + i);
  const p3 = n => n < 10 ? '.00' + n : n < 100 ? '.0' + n : '.' + n;
  const p4 = n => n < 10 ? '.000' + n : n < 100 ? '.00' + n : n < 1000 ? '.0' + n : '.' + n;
  function fBy(bps) {
        if (bps === 0) return '0  B';
        if (bps > 8388608) return `${((bps = (bps * 1.1920928955078125e-5 + .5) | 0) / 100) | 0}${P2[bps % 100]} MiB/s`;
        // 1/2/3 是速率字段里的哨兵值（拦截 / 漫游 / 异常），由 rSD 的速率合法性检查写入
        if (bps === 1) return '智能拦截中...'; //中兴网页后台本身速率的分度值最高也只能精确到 100bits.
        if (bps === 2) return '漫游中...'; //况且这里必须要保持一个正数来维持正常的微积分和避免错误0补偿
        if (bps === 3) return '异常网速！'; //不要追求官僚教条的软工，有事在注释里说，不要污染执行的代码。
        if (bps < 8700) return (bps * 0.001 | 0) === bps * 0.001 ? `${F_ARR[bps * 0.001]} kB/s` : `${((bps = (bps * 0.0125 + .5) | 0) / 100) | 0}${P2[bps % 100]} kB/s`; //或者8601.6，避免前期必须使用二进制1024-Based的导致破坏这个数据美感；频繁的单位切换也会增加人类仪表阅读负担，毕竟这是一个使用很多测控算法的东西。
        return `${((bps = (bps * 0.001220703125 + .5) | 0) / 10) | 0}.${bps % 10} KiB/s`;
    }

  // 累计流量 (bit) → 文本
  function fV(bits) {
        if (bits > 83886080000) return `${((bits = (bits * 1.1641532182693481e-6 + .5) | 0) / 10000) | 0}${p4(bits % 10000)} GiB`;
		  if (bits >= 8589934592) return `${((bits = (bits * 1.1920928955078125e-6 + .5) | 0) / 10) | 0}.${bits % 10} MiB`;
        if (bits > 8388608) return `${((bits = (bits * 1.1920928955078125e-3 + .5) | 0) / 10000) | 0}${p4(bits % 10000)} MiB`;
        if (bits > 8192) return `${((bits = (bits * 0.01220703125 + .5) | 0) / 100) | 0}${P2[bits % 100]} KiB`;
        return `${(bits * 0.125 + .5) | 0} B`;
    }

  // “官方值 | 积分值”双轨文本，以积分值决定用哪个单位，这样数值的微小变化容易看出来；而等到长期跑的时候，时间积累到了，大多数时候日用表现正常、不能让短期影响持续
  // 坚决用 | 0 位运算，严禁换回 Math.floor！脚本一挂就是几小时起步、按天按周运行，凡是启动前 5 分钟内能为后面几万帧省性能的取舍都不是问题。刚打开几秒官方值大、积分值小导致 | 0 溢出出负数或 undefined 怕个毛，既不丢统计数据也不可能误导人（看到负数谁都知道刚启动），说不定还是个彩蛋。心急吃不了热豆腐，你是快男吗？别急这一会儿。
  function fVD(bitsIntegral, bitsOfficial) {
        if (bitsIntegral > 8796093022208) return `${((bitsOfficial = (bitsOfficial * 1.1368683772161603e-9 + .5) | 0) / 10000) | 0}${p4(bitsOfficial % 10000)} | ${((bitsIntegral = (bitsIntegral * 1.1368683772161603e-9 + .5) | 0) / 10000) | 0}${p4(bitsIntegral % 10000)} TiB`;
        if (bitsIntegral > 83886080000) return `${(bitsOfficial * 1.1641532182693481e-10).toPrecision(5)} | ${(bitsIntegral * 1.1641532182693481e-10).toPrecision(5)} GiB`;
		  if (bitsIntegral > 8388608000) return `${((bitsOfficial = (bitsOfficial * 1.1920928955078125e-4 + .5) | 0) / 1000) | 0}${p3(bitsOfficial % 1000)} | ${((bitsIntegral = (bitsIntegral * 1.1920928955078125e-5 + .5) | 0) / 100) | 0}${P2[bitsIntegral % 100]} MiB`;
        if (bitsIntegral > 8388608) return `${((bitsOfficial = (bitsOfficial * 1.1920928955078125e-4 + .5) | 0) / 1000) | 0}${p3(bitsOfficial % 1000)} | ${((bitsIntegral = (bitsIntegral * 1.1920928955078125e-4 + .5) | 0) / 1000) | 0}${p3(bitsIntegral % 1000)} MiB`;
        if (bitsIntegral > 8192) return `${((bitsOfficial = (bitsOfficial * 0.01220703125 + .5) | 0) / 100) | 0}${P2[bitsOfficial % 100]} | ${((bitsIntegral = (bitsIntegral * 0.01220703125 + .5) | 0) / 100) | 0}${P2[bitsIntegral % 100]} KiB`;
        return `${(bitsOfficial * 0.125 + .5) | 0} | ${(bitsIntegral * 0.125 + .5) | 0} B`;}

  // 单字母单位的紧凑流量文本（B / K / M / G）。要么简洁，要么完整，所以不写“MB”这种半吊子。
  function fSV(bits) { //要偷懒或者简洁易读，就完整一点，不要弄个挂MB实则1024又不正确、又高不成低不就的偷一半懒；GNU本身也支持这种单字母UI写法.
    if (bits >= 84607500288) return (bits *= 1.1641532182693481e-10) < 10 ? `${((bits = (bits * 1000 + .5) | 0) / 1000) | 0}${p3(bits % 1000)}G` : bits < 100 ? `${((bits = (bits * 100 + .5) | 0) / 100) | 0}${P2[bits % 100]}G` : bits < 1000 ? `${((bits = (bits * 10 + .5) | 0) / 10) | 0}.${bits % 10}G` : `${(bits + .5) | 0}G`;
	if (bits > 8388608000) return `${(bits * 1.1920928955078125e-7 + .5) | 0}M`;
    if (bits > 8388608) return (bits *= 1.1920928955078125e-7) < 10 ? `${((bits = (bits * 1000 + .5) | 0) / 1000) | 0}${p3(bits % 1000)}M` : bits < 100 ? `${((bits = (bits * 100 + .5) | 0) / 100) | 0}${P2[bits % 100]}M` : `${((bits = (bits * 10 + .5) | 0) / 10) | 0}.${bits % 10}M`;
    if (bits >= 8192) return `${((bits = (bits * 0.001220703125 + .5) | 0) / 10) | 0}.${bits % 10}K`;
    return `${(bits * 0.125 + .5) | 0}B`;}

  // 秒 → “X天X时X分X秒”。刻意不用 %，实测这种减法写法更快。
  function fOT(totalSec) {
        if ((totalSec |= 0) < 0) return "";
        const d = (totalSec / 86400) | 0, h = ((totalSec -= d * 86400) / 3600) | 0, m = ((totalSec -= h * 3600) / 60) | 0;
        return d > 0 ? `${d}天${h}时${m}分${totalSec - m * 60}秒` : `${h}小时${m}分${totalSec - m * 60}秒`;} //跑过测试，这种写法实质性能较优

  // 解析官方的 <tag> … <Instance><ParaName>…</ParaName><ParaValue>…</ParaValue> … </Instance> 结构
  const _macC = Object.create(null); let _macN = 0; // MAC 集合几乎固定，微型缓存免去每帧重复 trim/toLowerCase/replaceAll（快 约10.4 倍）
  function nM(m) {
    if (!m) return '';
    const r = _macC[m];
    if (r !== undefined) return r;
    if (!(++_macN & 255)) for (const k in _macC) delete _macC[k];
    return _macC[m] = m.trim().toLowerCase().replaceAll('-', ':');
  }

  const UNESC_MAP = { '&#32;': ' ', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&amp;': '&' }; // &#39; 来自 escapeHTML 拼的 Mesh 假 XML
  const RX_CLI = /<ParaName>(MACAddress|UpRate|DownRate|UpThroughput|DownThroughput|Interface|IPAddress|HostName|AliasName|DisplayedPictureName|OnlineDuration|OnlineTime|LeaseTime)<\/ParaName>\s*<ParaValue>([^<]*)<\/ParaValue>|<\/Instance>/g; // 客户端列表只放行用到的 13 个字段，其余字段在正则引擎里原地跳过，不回 JS
  const RX_WAN = /<ParaName>(DualWANEnable|WANUpRate|WANDownRate|WANUpRate2|WANDownRate2)<\/ParaName>\s*<ParaValue>([^<]*)<\/ParaValue>|<\/Instance>/g;
  const RX_BYMAC = /<ParaName>(IPAddress|UploadSpeed|DownloadSpeed|BytesSend|BytesReceived|OnlineTimes)<\/ParaName>\s*<ParaValue>([^<]*)<\/ParaValue>|<\/Instance>/g;
  const RX_BIG_LAN = /<ParaName>(Active|MACAddress|Rssi|ParentDeviceMac|ParentDeviceName|Interface|IFAliasName|DevName|HostName|DisplayedPictureName|AliasName|DevMeshType|IPAddress|UploadSpeed|DownloadSpeed|BytesSend|BytesReceived|OnlineTime|OnlineTimes)<\/ParaName>\s*<ParaValue>([^<]*)<\/ParaValue>|<\/Instance>/g;
  const RX_MAC = /<ParaName>MACAddress<\/ParaName><ParaValue>([^<]+)<\/ParaValue>/g;
  function parseXml(xmlStr, tag, rx = /<ParaName>([^<]+)<\/ParaName>\s*<ParaValue>([^<]*)<\/ParaValue>|<\/Instance>/g) {
    if (!xmlStr) return [];
    const a = xmlStr.indexOf(`<${tag}>`), b = xmlStr.indexOf(`</${tag}>`, a);
    if (a < 0 || b < 0) return [];
    const list = [], body = xmlStr.slice(a + tag.length + 2, b), amp = body.includes('&');
    let o = null, m;
    rx.lastIndex = 0;
    while ((m = rx.exec(body)) !== null) {
      if (m[1] !== undefined) {
        (o ??= {})[m[1]] = amp && m[2].includes('&') ? m[2].replace(/&#32;|&lt;|&gt;|&quot;|&apos;|&#39;|&amp;/g, k => UNESC_MAP[k]) : m[2];
      } else if (o) {
        list.push(o); o = null;
      }
    }
    return list;
  }
  // ---[4]------------------------ 样式注入 ------------------------
  // 分组顺序即层叠顺序，改动前请留意后面的规则会覆盖前面的同级选择器。
  (document.head || document.documentElement).appendChild(Object.assign(document.createElement('style'), { innerHTML: `.config-item{
        clear:both;}.config-item-box{display:flex!important;
        align-items:stretch!important;padding-bottom:
        12px!important;}.config-item .logo{width:33%!important;
        float:none!important;display:flex!important;flex-direction:row;}.config-item .dev-intro{flex:1;display:flex!important;flex-direction:column;justify-content:flex-start;min-height:100px;padding-bottom:0!important;margin-bottom:0!important;}.config-item .info{width:27%!important;float:none!important;display:flex!important;flex-direction:column;justify-content:flex-start;padding:0 10px!important;border-right:1px solid #eee;}.config-item .speed{width:40%!important;float:none!important;display:flex!important;flex-direction:column;justify-content:center;padding:0 10px!important;}.geek-row{display:flex;justify-content:space-between;align-items:center;white-space:nowrap;height:20px;}
    .geek-label{width:110px;color:#333;font-weight:bold;}.geek-val-box{flex:1;display:flex;gap:15px;margin-left:10px;}.geek-fixed-width{display:inline-block;width:120px;}.geek-right-box{text-align:right;min-width:220px;font-weight:bold;}.c-up{color:#ff4c00;}.c-down{color:#0059fa;}.gege-up-box,.gege-down-box{margin-top:auto!important;margin-bottom:0!important;width:95%;}.gege-ratio-box{margin-top:10px;width:95%;margin-bottom:5px;}.t-row{font-size:12px;font-weight:bold;margin-bottom:2px;display:flex;justify-content:space-between;font-family:Consolas;}.zte-thin-bar{width:100%;height:3px;background:rgba(0,0,0,0.05);border-radius:1.5px;overflow:hidden;}.zte-thin-bar-inner{width:100%;height:100%;transform-origin:left;transform:scaleX(0);transition:transform 0.5s ease-out;}.zte-thin-bar-inner.up{background:#ff4c00;}.zte-thin-bar-inner.down{background:#0059fa;}.gege-ratio-top{display:flex;justify-content:space-between;font-size:12px;font-weight:bold;margin-bottom:2px;}.gege-ratio-bar{width:100%;height:4px;background:#0059fa;border-radius:2px;overflow:hidden;}.gege-ratio-bar-inner{width:100%;height:100%;background:#ff4c00;transform-origin:left;transform:scaleX(0);transition:transform 0.5s ease-out;}.zte-enhance-speed{display:flex;flex-direction:column;gap:6px;width:100%;font-family:Consolas;}
    .zte-bar-wrap{position:relative;width:100%;border-radius:4px;border:1px solid;font-size:13px;font-weight:bold;overflow:hidden;padding:3px 8px;display:flex;justify-content:space-between;align-items:center;z-index:1;box-sizing:border-box;}.zte-bar-wrap span{font-size:inherit;font-weight:inherit;}.zte-bar-up{color:#ff4c00;border-color:rgba(255,76,0,0.3);}.zte-bar-down{color:#0059fa;border-color:rgba(0,89,250,0.3);}.zte-bar-up::before{content:'';position:absolute;left:0;top:0;bottom:0;right:0;z-index:-1;background:rgba(255,76,0,0.12);transform-origin:left;transform:scaleX(var(--p-up,0));transition:transform 0.5s;}.zte-bar-down::before{content:'';position:absolute;left:0;top:0;bottom:0;right:0;z-index:-1;background:rgba(0,89,250,0.12);transform-origin:left;transform:scaleX(var(--p-down,0));transition:transform 0.5s;}#config-list.gege-list-container{contain:content!important;background-color:#ffffff!important;border-radius:8px!important;border:1px solid #e0e0e0!important;padding:20px 30px!important;box-shadow:0 2px 10px rgba(0,0,0,0.02)!important;margin-top:10px!important;}.gege-section{margin-bottom:10px;}
    .gege-section:last-child{margin-bottom:0;}.gege-list-container .config-title{font-size:16px!important;font-weight:bold!important;color:#333!important;margin:15px 0 10px 0!important;padding-bottom:5px!important;}.gege-list-container .gege-section:first-child .config-title{margin-top:0!important;}.gege-empty-state{color:#999!important;font-size:14px!important;padding:0 0 15px 5px!important;border-bottom:1px solid #f0f0f0!important;margin-bottom:5px!important;}.gege-list-item{content-visibility:auto;contain-intrinsic-size:auto 130px;background-color:transparent!important;border-bottom:1px solid #f0f0f0!important;padding:15px 10px!important;margin-bottom:0!important;border-radius:0!important;}
    .gege-list-item:last-child{border-bottom:none!important;}#zte-geek-board{contain:layout;background-color:transparent!important;border-left:4px solid #0059fa!important;border-radius:0!important;padding:5px 0 5px 15px!important;margin:10px 0 15px 0!important;box-shadow:none!important;border-bottom:1px solid #f0f0f0!important;font-size:14px;display:flex;flex-direction:column;gap:6px;padding-bottom:15px!important;}#gege-global-overlay #zte-geek-board.geek-frozen-pane{position:sticky!important;top:0px!important;z-index:100!important;background-color:#f3f4f5!important;margin-top:0!important;padding-top:15px!important;box-shadow:0 10px 15px -3px rgba(0,0,0,0.05)!important;border-radius:0 0 8px 8px!important;}.gege-pin{cursor:pointer;font-size:11px;filter:grayscale(100%);opacity:0.5;transition:transform 0.2s;margin-left:2px;}
    .gege-pin.active{filter:none;opacity:1;transform:scale(1.1);}#gege-global-overlay{position:fixed;top:0;right:0;bottom:0;background:#f3f4f5;z-index:9999;overflow-y:auto;padding-bottom:50px;left:0;transition:left 0.3s ease;}@media (min-width: 1025px) and (orientation: landscape){#gege-global-overlay{left:max(15%, 240px);}}@media (max-width: 768px){.geek-right-box:has(#gb-wan-zero-up),.geek-right-box:has(#gb-cur-up-vol){display:none!important}.gege-list-item{padding:12px 10px!important}.config-item-box{position:relative!important;flex-direction:column!important;padding-bottom:0!important}.config-item .info,.config-item .logo,.config-item .speed{width:100%!important;border:none!important;padding:0!important;position:static!important}.config-item .dev-intro{min-height:auto!important;justify-content:center!important;padding-right:108px!important}.config-item .logo{padding-bottom:4px!important;position:relative!important}.gege-rssi{position:absolute!important;left:25px;top:calc(50% - 29px);transform:translate(-50%,-100%);font-size:11px!important;line-height:1.2;z-index:1}.gege-online-time{white-space:nowrap}.gege-online-time::before{content:none!important}.t-row{white-space:nowrap}.config-item .info{flex-direction:column!important;margin:0 0 6px 0!important;gap:2px!important}.dev-ip{position:absolute!important;top:0!important;right:0!important;font-size:11px!important;background:#e0e8f5;color:#0059fa!important;padding:2px 6px!important;border-radius:4px;font-weight:bold;line-height:1.2;z-index:20;width:auto!important;display:flex!important;flex-direction:column;align-items:flex-end}.dev-number{width:auto!important;margin:0!important;font-size:11px!important}.gege-via{display:block!important;font-size:10px!important;line-height:1.3!important;max-width:92px;overflow:hidden;text-overflow:ellipsis}.gege-ratio-box{width:100%!important;margin-top:2px!important;margin-bottom:0!important}.gege-down-box{width:100%!important;margin-top:2px!important}#zte-geek-board{padding:8px!important;gap:0!important;font-size:11.5px!important}.geek-row{height:auto!important;flex-wrap:wrap!important;margin-bottom:4px!important;justify-content:flex-start!important;gap:2px 6px!important;line-height:1.3!important}.geek-label{width:auto!important;min-width:60px!important;font-size:11.5px!important;flex:0 0 auto!important}.geek-val-box{width:auto!important;flex:1 1 0%!important;display:flex!important;flex-wrap:wrap!important;margin-left:0!important;gap:2px 6px!important}.geek-fixed-width{width:auto!important}.geek-right-box{width:100%!important;flex:0 0 100%!important;text-align:left!important;font-size:11.5px!important;margin-top:2px!important;margin-left:0!important}.gege-list-container{padding:8px!important}.zte-enhance-speed{gap:4px!important}}#zte-geek-board{position:relative!important;overflow:visible!important;}#gege-speed-chart{position:absolute;z-index:25;box-sizing:border-box;cursor:move;user-select:none;touch-action:none;container-type:inline-size;left:max(520px,52%);top:2px;width:clamp(320px,30%,650px);height:112px;}@media (max-width:768px){#gege-speed-chart{left:10px;width:clamp(180px,calc(100% - 20px),320px);height:96px}}#gege-speed-chart canvas{display:block;width:100%;height:100%;}.gege-chart-head,.gege-chart-foot{position:absolute;left:clamp(28px,8%,36px);right:8px;display:flex;align-items:center;pointer-events:none;font:bold clamp(9px,2.1cqw,11px) system-ui,sans-serif;white-space:nowrap;overflow:hidden;}.gege-chart-head{top:2px;color:#111;gap:8px;}.gege-chart-head [data-gc="range"]{color:#666;font-weight:normal;overflow:hidden;text-overflow:ellipsis;margin-left:auto;}.gege-chart-foot{bottom:4px;justify-content:flex-start;gap:clamp(3px,1.1cqw,12px);}.gege-chart-foot span{min-width:0;overflow:hidden;text-overflow:ellipsis;}.gc-up{color:#ff4c00;flex:0 1 auto;}.gc-down{color:#0b5;flex:0 1 auto;}.gc-extra{color:#666;text-align:right;margin-left:auto;flex:1 1 0;min-width:0;}#gege-speed-chart .gege-chart-resize{position:absolute;right:-4px;bottom:-4px;width:13px;height:13px;border-right:3px solid #0059fa;border-bottom:3px solid #0059fa;cursor:nwse-resize;border-radius:2px;}.gege-via{order:1;color:#9b72cf;font-size:12px;font-weight:bold;white-space:nowrap;}.gege-online-time:not(:empty)::before{content:'在线：'}@keyframes gege-glow0{0%{opacity:0}12%{opacity:1}100%{opacity:0}}@keyframes gege-glow1{0%{opacity:0}12%{opacity:1}100%{opacity:0}}.gege-dev-new{position:relative}.gege-dev-new::after{content:'';position:absolute;inset:0;pointer-events:none;border-left:3px solid #18a058;background:linear-gradient(90deg,rgba(24,160,88,.15),rgba(24,160,88,.03) 55%,transparent);opacity:0;animation:gege-glow0 2.6s ease-out}#zte-geek-board::after{content:'';position:absolute;left:-4px;top:0;right:0;bottom:0;pointer-events:none;opacity:0}#zte-geek-board.gb-in::after{background:linear-gradient(90deg,#18a058 0,#18a058 4px,rgba(24,160,88,.18) 4px,rgba(0,198,255,.06) 45%,transparent 100%)}#zte-geek-board.gb-out::after{background:linear-gradient(90deg,#ff9800 0,#ff9800 4px,rgba(255,152,0,.18) 4px,rgba(255,76,0,.05) 45%,transparent 100%)}#zte-geek-board.gb-f0::after{animation:gege-glow0 1.4s ease-out}#zte-geek-board.gb-f1::after{animation:gege-glow1 1.4s ease-out}@media (max-width:768px){.geek-val-box>span:has(#gb-wan-up-bps),.geek-right-box:has(#gb-wan-up-bps),#gb-pwan-bps-container,.geek-right-box:has(#gb-wc-pu){display:none!important}.geek-val-box>span:has(#gb-wan-up-vol),.geek-val-box>span:has(#gb-ratio-display){flex-basis:100%;margin-left:0!important}.geek-label{min-width:88px!important}.config-item .dev-intro .gege-up-box{width:auto!important;margin-right:-108px!important}.gege-up-box .t-row>span{white-space:nowrap}}
    ` }));
  window.gegeRenderedMacs = new Set();

  // ---[5]------------------------ 核心采样引擎 refreshSpeedData ------------------------
  async function rSD(pWT = null, sT = null) {
    if (isF && pWT === null) return;
    isF = !0;
    let n, wT;
    try {
      if (pWT !== null) {
        wT = pWT; n = sT || performance.now();
      } else {
        wT = await gWT(); n = performance.now();}
      window.__gLWT = wT; // 保障解耦模式全局缓存不丢失
      // LAN 帧比 WAN 帧稀疏：lCxtT 与上次处理的相同，说明这是同一份 LAN 数据的重复使用
      const lanNow = lCxtT ?? n,
        新LAN帧 = lCxtT === null || lCxtT !== lCxtProcessedT,
         lanDt = lCxtT !== null && lCxtProcessedT !== null && 新LAN帧 ? Math.min((lanNow - lCxtProcessedT) * .001, CONFIG.forceMeshMode & 2 ? 30 : CONFIG.lanRefreshInterval) : CONFIG.lanRefreshInterval;
      // ---- 1. WAN 瞬时速率 ----
      let cWU, cWD, u2 = 0, d2 = 0;
      if (!wanCompat) {
        const wI = parseXml(wT, 'OBJ_HOME_BASICINFO_ID', RX_WAN)[0] || {};
        S.hasW2 = wI.DualWANEnable === '1';
        cWU = gWUp(wI, 'WANUpRate'); cWD = gWDn(wI, 'WANDownRate');
        if (S.hasW2) { u2 = s2b(wI.WANUpRate2); d2 = s2b(wI.WANDownRate2); }
      } else {
        const wI = parseXml(wT, wanCompat.n)[0] || {};
        S.hasW2 = !!wanCompat.wE && wI[wanCompat.wE] === '1';
        cWU = gWUp(wI, wanCompat.uK); cWD = gWDn(wI, wanCompat.dK);
        if (S.hasW2) { u2 = s2b(wI[wanCompat.wU]); d2 = s2b(wI[wanCompat.wD]); }
      }
      记总速率图(cWU, cWD);
      // ---- 2. 第二条 WAN 的积分 ----
      if (S.hasW2) {
        if (!S.w2LT) S.w2LT = n;
        else if (S.w2U !== u2 || S.w2D !== d2) {
          if (S.w2U > 0) S.w2TotUp += (S.w2U + u2) * (n - S.w2LT) * 0.0005; else if (u2 > 0) S.w2TotUp += u2 * 0.5 * CONFIG.wanRefreshInterval;
          if (S.w2D > 0) S.w2TotDn += (S.w2D + d2) * (n - S.w2LT) * 0.0005; else if (d2 > 0) S.w2TotDn += d2 * 0.5 * CONFIG.wanRefreshInterval;
          S.w2LT = n;
        }
        S.w2U = u2; S.w2D = d2;
      }
      // ---- 3. 解析 LAN 设备列表 ----
      if (S.pLC !== lCxt) { // LAN 帧比 WAN 帧稀，同一份文本只解析、换算一次，挂在解析结果上给后面的 WAN 帧复用。同一份 lCxt 直接复用已建好的 cI / cArr / cSU / cSD，非 LAN 帧零对象分配
        S.pL = parseXml(lCxt, "OBJ_CLIENTS_ID", RX_CLI); S.pLC = lCxt;
        S.pCI = Object.create(null); S.pCA = []; S.pSU = S.pSD = 0;
        for (const d of S.pL) if (d.MACAddress) {
          const m = nM(d.MACAddress), u = s2b(d.UpRate), dn = s2b(d.DownRate);
          const entry = { m, rawU: u, rawD: dn, upRate: u, dnRate: dn, iface: d.Interface || "", offUp: (+d.UpThroughput || 0) * 8000, offDn: (+d.DownThroughput || 0) * 8000, onSec: +(d.OnlineDuration || d.OnlineTime || d.LeaseTime || 0), name: d.AliasName || d.HostName || d.DisplayedPictureName || "", ip: d.IPAddress || "", s: null };
          if (!S.pCI[m]) S.pCA.push(entry);
          S.pCI[m] = entry;
          S.pSU += u; S.pSD += dn;
        }
      } else {
        for (const e of S.pCA) { e.upRate = e.rawU; e.dnRate = e.rawD; }
      }
      let cSU = S.pSU, cSD = S.pSD, iD = !!window.gegeForceUIRedraw || S.pCA.length !== window.gegeRenderedMacs.size;
      // ---- 4. 判断设备列表是否需要重绘 ----
      if (!iD) for (const e of S.pCA) if (!window.gegeRenderedMacs.has(e.m)) { iD = !0; break; }
      S.ol ||= document.getElementById('gege-global-overlay');
      if (iD) { // 只在设备名单变化时结算下线设备，不为“收起面板期间设备连上又断开再隔几小时重连”这种极小众场景每帧全表遍历
        for (const m in S.cls) if (!S.pCI[m]) { // 已经下线的设备：把最后一段速率按半个周期补进积分，然后速率清零
          const cS = S.cls[m]; let dt = (lanNow - cS.lUT) * .001;
          if (dt > lanDt) dt = lanDt; dt *= .5;
          cS.intUp += cS.upR * dt;
          cS.intDn += cS.dnR * dt;
          cS.upR = cS.dnR = 0;
        }
      }
      if (S.ol?.style.display === 'block' && (iD || !S.ol.querySelector('.gege-list-item'))) {
        bVD(S.ol);
        window.gegeRenderedMacs = new Set(Object.keys(S.pCI));
        window.gegeForceUIRedraw = !1;
      }
      // ---- 5. WAN 主线路积分 ----
      // 积分公式里的 0.0005 = ½ × (1/1000)：毫秒换成秒，再取梯形的一半；上一帧速率为 0 时没有起点可积，按半个刷新周期估算并记入“0 估算”
      if (!S.wLT) {
        S.wLT = n;
      }
      else if (cWU !== S.wInstUp || cWD !== S.wInstDn) {
        if (S.wInstUp > 0) { S.wTotUp += (S.wInstUp + cWU) * (n - S.wLT) * 0.0005; }
        else if (cWU > 0) { S.wTotUp += cWU * 0.5 * CONFIG.wanRefreshInterval; S.wZEU += cWU * 0.5 * CONFIG.wanRefreshInterval; S.wZEUC++; }
        if (S.wInstDn > 0) { S.wTotDn += (S.wInstDn + cWD) * (n - S.wLT) * 0.0005; }
        else if (cWD > 0) { S.wTotDn += cWD * 0.5 * CONFIG.wanRefreshInterval; S.wZED += cWD * 0.5 * CONFIG.wanRefreshInterval; S.wZEDC++; }
        S.wLT = n;
      }
      // ---- 6. 读档（readSaveData = 2）：只在第一帧加载一次本地快照 ---- 快照早于最近一次清零，就视为作废
      if (CONFIG.readSaveData === 2 && !S.snapLoaded) { try { const sp = typeof GM_getValue !== 'undefined' ? GM_getValue('ha_snapshot') : null; S.snap = sp && sp.timestamp > (typeof GM_getValue !== 'undefined' ? (GM_getValue('gege_reset_ms', 0) || 0) : 0) ? sp : {}; if(S.snap.global) { S.wTotUp = S.wTotUp === 0 ? S.snap.global.wan_up || 0 : S.wTotUp; S.wTotDn = S.wTotDn === 0 ? S.snap.global.wan_down || 0 : S.wTotDn; S.lTotUp = S.lTotUp === 0 ? S.snap.global.lan_integral_up || 0 : S.lTotUp; S.lTotDn = S.lTotDn === 0 ? S.snap.global.lan_integral_down || 0 : S.lTotDn; } WC.u = S.snap.wc_up; WC.d = S.snap.wc_down; } catch(e){console.warn(e);} S.snapLoaded = !0; }
      // ---- 7. 逐设备：建档 / 官方计数器恢复状态机 / 速率合法性检查 ----
      // 同一接口（如同一个 Wi-Fi 频段）下的设备由路由器同时刷新，下面记录“本轮被刷新过的接口”
      const 本轮刷新接口 = lCxtT !== null && 新LAN帧 ? new Set() : null;
      const hid = 本轮刷新接口 && (CONFIG.forceMeshMode === 2 || window.gegeLastMeshDevCount > 0 || Object.keys(window.gegeHiddenDevices).length > 0) ? window.gegeHiddenDevices : null;
      for (let i = 0; i < S.pCA.length; i++) {
        const cC = S.pCA[i], m = cC.m; let cS = S.cls[m];
        if (!cS) { // 第一次见到这台设备：建档；readSaveData 为 1 或 3 时，把路由器后台已有的累计值直接当作本期流量的起点
          const spD = (CONFIG.readSaveData === 2 && S.snap && S.snap.devices && S.snap.devices[m]) || null;
          cS = S.cls[m] = {
            upR: cC.upRate, dnR: cC.dnRate, lUT: lanNow,
            intUp: CONFIG.readSaveData === 3 ? cC.offUp : (spD ? (spD.integral_up || 0) : 0), intDn: CONFIG.readSaveData === 3 ? cC.offDn : (spD ? (spD.integral_down || 0) : 0),
            uB: (CONFIG.readSaveData === 1 || CONFIG.readSaveData === 3) ? 0 : (spD ? cC.offUp - (spD.up || 0) : cC.offUp),
            dB: (CONFIG.readSaveData === 1 || CONFIG.readSaveData === 3) ? 0 : (spD ? cC.offDn - (spD.down || 0) : cC.offDn),
            lU: cC.offUp, lD: cC.offDn, aR: 0, dpU: 0, dpD: 0,
            oU: cC.offUp, oD: cC.offDn, hU: new Uint32Array(32), hD: new Uint32Array(32), hIdx: 0,
            ifc: cC.iface, name: cC.name || spD?.name || m, ip: cC.ip || spD?.ip || '', // 真实流量；ip 是最后一次见到的
            // 下面这些原本是运行中按条件追加的；一次写全，所有设备共用一个隐藏类。会反复写小数的给 0（原地改写不分配），靠“有没有值”判断的给 undefined
            onS: 0, qU: 0, qD: 0, zEU: 0, zED: 0, zUC: 0, zDC: 0, dbC: 0,
            rssi: undefined, lRs: undefined, via: undefined, viaMac: undefined, phy: undefined, haOff: undefined
          };
        } else {
          if (cC.offUp < cS.lU || cC.offDn < cS.lD) { // 官方累计值回退：把负增量并进基线与原点（保持周期流量连续），记下回退前的值
            if (cC.offUp < cS.lU) { cS.uB += cC.offUp - cS.lU; cS.oU += cC.offUp - cS.lU; cS.dpU = cS.lU; }
            if (cC.offDn < cS.lD) { cS.dB += cC.offDn - cS.lD; cS.oD += cC.offDn - cS.lD; cS.dpD = cS.lD; }
            cS.aR = 3; //前面已经讲过原因，不要跟我讲可复用性、特定特殊性，大不了我搞个3e-9不就不可能冲突了？
          }
          else if (cS.aR === 3) {
            if (cC.offUp > cS.lU || cC.offDn > cS.lD) {
              if (cS.dpU && cC.offUp - cS.lU > cS.dpU * 0.975 && cS.dpD && cC.offDn - cS.lD > cS.dpD * 0.975) {
                if (cC.offUp - cS.lU < cS.dpU * 1.1 || cC.offUp - cS.lU < cS.dpU + CONFIG.宽带最大外网上行速率 * lanDt) {
                  cS.uB += cS.dpU; cS.oU += cS.dpU;
                } else {
                  cS.uB += cC.offUp - cS.lU; cS.oU += cC.offUp - cS.lU;
                }
                if (cC.offDn - cS.lD < cS.dpD * 1.1 || cC.offDn - cS.lD < cS.dpD + CONFIG.宽带最大外网下行速率 * lanDt) {
                  cS.dB += cS.dpD; cS.oD += cS.dpD;
                } else {
                  cS.dB += cC.offDn - cS.lD; cS.oD += cC.offDn - cS.lD;
                }
                cS.aR = 2;
                if (CONFIG.盲漫游 === undefined) CONFIG.盲漫游 = 1; // 出现过这种回退，说明这台路由器会“盲漫游”
              } else {
                cS.aR = 0;
              }
              cS.dpU = 0; cS.dpD = 0;
            }
          }
          else if (新LAN帧 && cS.aR > 0) cS.aR--;
          if (cS.aR !== 3 && cS.ifc !== cC.iface) {
            if (CONFIG.盲漫游 !== 0) cS.aR = 1;
            if (CONFIG.盲漫游 === 1) cS.aR = 2;
          }
          cS.ifc = cC.iface;
          if (cC.name) cS.name = cC.name;
          if (cC.ip) cS.ip = cC.ip;
        }

        // 速率合法性检查：不可信的速率换成哨兵值，并从代数和里扣掉
        cC.s = cS;
        if (cC.upRate > 6e8) { cSU -= cC.upRate; cC.upRate = 3; }
        else if (cS.aR === 2) { cSU -= cC.upRate; cC.upRate = 2; }
        else if (cS.aR === 1 && cC.upRate > CONFIG.宽带最大外网上行速率 * 1.2 && cC.upRate > 32e7) { cSU -= cC.upRate; cC.upRate = 1; }
        if (cC.dnRate > 24e8) { cSD -= cC.dnRate; cC.dnRate = 3; }
        else if (cS.aR === 2) { cSD -= cC.dnRate; cC.dnRate = 2; }
        else if (cS.aR === 1 && (cC.dnRate > CONFIG.宽带最大外网下行速率 || cC.dnRate > 36e7)) { cSD -= cC.dnRate; cC.dnRate = 1; }
        if (本轮刷新接口 && cS.aR === 0 && (!hid || !hid[m]) && (cC.upRate !== cS.upR || cC.dnRate !== cS.dnR)) 本轮刷新接口.add(cC.iface);
        cS.onS = cC.onSec;
        cS.lU = cC.offUp;
        cS.lD = cC.offDn;
      }
      // ---- 8. LAN 速率代数和的积分 ----
      if (!S.lLT) {
        S.lLT = lanNow;
      } else if (cSU !== S.lInstUp || cSD !== S.lInstDn) {
        if (S.lInstUp > 0) S.lTotUp += (S.lInstUp + cSU) * (lanNow - S.lLT) * 0.0005;
        else if (cSU > 0) S.lTotUp += cSU * 0.5 * lanDt;
        if (S.lInstDn > 0) S.lTotDn += (S.lInstDn + cSD) * (lanNow - S.lLT) * 0.0005;
        else if (cSD > 0) S.lTotDn += cSD * 0.5 * lanDt;
        S.lLT = lanNow;
      }
      S.lInstUp = cSU; S.lInstDn = cSD;
      // ---- 9. 逐设备积分：速率变了，或同接口的其他设备刚被路由器刷新过，就结算一次 ----
      for (let i = 0; i < S.pCA.length; i++) {
        const cC = S.pCA[i], cS = cC.s;
        if (cC.upRate !== cS.upR || cC.dnRate !== cS.dnR || cS.aR === 0 && (!hid || !hid[cC.m]) && 本轮刷新接口?.has(cC.iface)) {
          if (cS.upR > 0) { cS.intUp += (cS.upR + cC.upRate) * (lanNow - cS.lUT) * 0.0005; }
          else if (cC.upRate > 0) { cS.intUp += cC.upRate * lanDt * 0.5; cS.zEU = (cS.zEU || 0) + cC.upRate * lanDt * 0.5; cS.zUC = (cS.zUC || 0) + 1; }
          if (cS.dnR > 0) { cS.intDn += (cS.dnR + cC.dnRate) * (lanNow - cS.lUT) * 0.0005; }
          else if (cC.dnRate > 0) { cS.intDn += cC.dnRate * lanDt * 0.5; cS.zED = (cS.zED || 0) + cC.dnRate * lanDt * 0.5; cS.zDC = (cS.zDC || 0) + 1; }
          cS.upR = cC.upRate;
          cS.dnR = cC.dnRate;
          cS.lUT = lanNow;
        }
      }
      // ---- 10. 收尾：标记这份 LAN 数据已处理，渲染，按节拍刷新信号强度与网口协商 ----
      if (lCxtT !== null && 新LAN帧) lCxtProcessedT = lCxtT;
      S.wInstUp = cWU;
      S.wInstDn = cWD;
      rUI(cWU, cWD, cSU, cSD, S.pCI, S.pCA);
      if (S.ol?.style.display === 'block') {
        S.lTick = (S.lTick + 1) & ((CONFIG.信号强度刷新周期 << 3) - 1);
        if ((S.lTick & (CONFIG.信号强度刷新周期 - 1)) === 1 && CONFIG.forceMeshMode !== 2) fRSSI();
        if (S.lTick === 1) fPHY();
      }} 
      catch (e) {
      console.error("[哥哥科技] 周期采样中断:", e); }
    finally {
      isF = !1;}
  }

  // ---[6]------------------------ 周期结算与 CSV 导出 ------------------------
  // 周期判断线的计算在 [3] 的 S.calcTime
  const csvRow = a => a.map(v => `"${(typeof v === 'string' && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(v) ? "'" + v : String(v ?? '')).replaceAll('"', '""')}"`).join(','); // RFC 4180 加引号 + 公式注入防护
  function buildCSV() {
    return ((sp, now, start) => '\uFEFF' + [
      csvRow([`哥哥科技 硬路由 NPU 增强系列：专用组件 ${版本号} 生成`]),
      csvRow([`统计周期：${new Date(start + CONFIG.时区补偿).toISOString().replace('T', ' ').slice(0, 19)} 至 ${new Date(now + CONFIG.时区补偿).toISOString().replace('T', ' ').slice(0, 19)} (UTC${CONFIG.时区补偿 > 0 ? '+' : ''}${CONFIG.时区补偿 / 3600000})${CONFIG.readSaveData === 1 ? ' （含路由器后台读档）' : ''}`]),
      '"--- [全局统计] ---"',
      csvRow(['WAN总上传(bit)','WAN总下载','高精全局上行','高精全局下行','LAN积分总上行','LAN积分总下行','本次在线总上行','本次在线总下行(b)']),
      csvRow([Math.round(sp.global?.wan_up||0),Math.round(sp.global?.wan_down||0),Math.round(sp.global?.lan_high_up||0),Math.round(sp.global?.lan_high_down||0),Math.round(sp.global?.lan_integral_up||0),Math.round(sp.global?.lan_integral_down||0),Math.round(sp.global?.lan_off_up||0),Math.round(sp.global?.lan_off_down||0)]),
      '',
      '"--- [设备明细] ---"',
      csvRow(['设备名称','MAC地址','IP地址','状态/接口','高精上行','高精下行','积分上行','积分下行','官方上行','官方下行']),
      ...Object.entries(sp.devices || {}).map(d => csvRow([d[1].name,d[0],d[1].ip,d[1].status,Math.round(d[1].up||0),Math.round(d[1].down||0),Math.round(d[1].integral_up||0),Math.round(d[1].integral_down||0),Math.round(d[1].raw_up||0),Math.round(d[1].raw_down||0)])),
      '',
      csvRow(['Bro-Stat@哥哥科技 https://space.bilibili.com/501430041']),
      csvRow(['项目主页: https://github.com/ucxn/ZTE-Stat_Max']),
      csvRow(['脚本下载: https://scriptcat.org/users/203510'])
    ].join('\r\n'))(
      S.cSnap || {}, 
      S.cSnap?.timestamp || Date.now(), 
      (CONFIG.readSaveData === 2 && typeof GM_getValue !== 'undefined' ? GM_getValue('gege_reset_ms', null) : null) || performance.timeOrigin || Date.now()
    );}

  // 结算：导出 CSV（下载 + 弹窗备份）→ 记录结算时间 → 清零所有累计量 → 重新计算下个周期的时间点
function doSettle(nowMs) {
    S._RST = !0; // 防重入锁
    const csv = buildCSV();
    Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8;'})), download: `哥哥科技_路由器统计数据导出_${new Date(nowMs + CONFIG.时区补偿).toISOString().slice(2, 19).replace(/[-:]/g, '').replace('T', '_')}_${nowMs}.csv` }).click(); // 文件
    const w = window.open('about:blank', '_blank'); // 结算弹窗：下载按钮失败时可以复制 CSV 文本手动保存
    if (w) {
      w.document.write(`<!DOCTYPE html><html><head><title>流量结算备份</title></head><body style="background:#f3f4f5;font-family:system-ui,sans-serif;padding:40px 20px;color:#333;"><div style="background:#fff;padding:30px;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.05);max-width:850px;margin:0 auto;"><h2 style="color:#0059fa;margin-top:0;border-bottom:2px solid #f0f0f0;padding-bottom:15px;">本次数据结算周期已结束</h2><p style="font-size:14px;line-height:1.7;color:#555;"><b>哥哥科技提示您：</b>请点击下方下载按钮将 CSV 报表保存到本地。<br>若下载失败，请点击复制按钮，新建文本文档粘贴后将拓展名改为 .csv 即可。</p><button id="dl-btn" style="background:#0059fa;color:#fff;border:none;padding:12px 24px;border-radius:6px;font-weight:bold;cursor:pointer;margin-right:10px;">📥 再次下载 CSV</button><button id="cp-btn" style="background:#4caf50;color:#fff;border:none;padding:12px 24px;border-radius:6px;font-weight:bold;cursor:pointer;">📋 一键复制内容</button><div style="background:#282c34;color:#abb2bf;padding:15px;border-radius:8px;overflow-x:auto;margin-top:20px;"><pre id="csv-data" style="margin:0;font-size:13px;line-height:1.5;"></pre></div></div><script>document.getElementById('dl-btn').onclick=function(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([document.getElementById('csv-data').textContent],{type:'text/csv;charset=utf-8;'}));a.download='哥哥科技_路由器统计数据补下_${nowMs}.csv';a.click();};document.getElementById('cp-btn').onclick=function(){let t=document.createElement('textarea');t.value=document.getElementById('csv-data').textContent;document.body.appendChild(t);t.select();try{document.execCommand('copy');alert('复制成功！');}catch(e){alert('复制失败，请手动全选复制');}document.body.removeChild(t);};</script></body></html>`);
      w.document.getElementById('csv-data').textContent = csv;
    }
    GM_setValue('gege_reset_ms', nowMs);
    GM_setValue('ha_snapshot', { timestamp: nowMs, global: {}, devices: {} }); S.snap = {}; S.cSnap = null; WC.u = WC.d = WC.rx = undefined;
    // 结算按月/按周才触发一次，不为了“结算瞬间恰好网速纹丝不动差那几秒”往这里塞一堆时间戳重置与临时变量，别教条主义
    S.wTotUp = S.wTotDn = S.w2TotUp = S.w2TotDn = S.lTotUp = S.lTotDn = S.wZEU = S.wZED = S.wZEUC = S.wZEDC = S.lwTU = S.lwTD = 0; // 内存原地清零；lwTU 不清的话下一个窗口的平均速率会算成负数
    Phys.tU = Phys.tD = Phys.zEU = Phys.zED = Phys.zEUC = Phys.zEDC = 0; for (const k in Phys.p) Phys.p[k].tU = Phys.p[k].tD = 0; // 物理口和逻辑 WAN 同一个周期起点：内外网比取两者平均，外网计数器首帧也从这里借起点
    S.lLT = performance.now();
    for (const k in S.cls) { const s = S.cls[k]; s.intUp = s.intDn = s.zEU = s.zED = s.zUC = s.zDC = 0; s.uB = s.oU = s.lU; s.dB = s.oD = s.lD; s.hU.fill(0); s.hD.fill(0); } // 内存原地清零底表
    document.getElementById('gb-w-bnr')?.remove(); // 预警横幅
    S.calcTime(Math.max(nowMs, S.Force_MS - CONFIG.自动导出 * 60000 + 1000) + CONFIG.时区补偿); // 瞬间算出下月/下周新判断线
    window.gegeForceUIRedraw = !0; // 重绘 UI
    setTimeout(() => { S._RST = !1; }, 2000); // 解开安全锁
  }

  // 内外网流量比：LAN 侧流量 / WAN 侧流量。
  // LAN 侧有两种估计（积分值、高精值），按它们与 WAN 的吻合程度挑选或取平均。
const calcStageRatio = (W, L_int, L_hp) => {
    if (W === 0) return 1.0;
    const L_max = Math.max(L_int, L_hp);
    if (L_int > 0.84 * W && L_hp > 0.75 * W && (L_max < 1.5 * W || Math.abs(L_int - L_hp) < 0.6 * W)) {
        return ((L_int + L_hp) / (2 * W));
    } else if (Math.min(L_int, L_hp) < W && W < L_max && L_max < 1.5 * W) {
        return L_max / W;
    } else {
        return (Math.abs(L_int - W) < Math.abs(L_hp - W) ? L_int : L_hp) / W; }
  };

  // ---[7]------------------------ 可视化部件：火花线 / 图标 / 信号 / 总速率曲线 ------------------------
  // 火花线：取 32 点环形缓冲里最近 16 个采样（从旧到新），按 maxValue 缩放到 ▂~█ 八档
// 设备卡片的节点与数值缓存（it._gege）的模板：每张卡片都从它复制，所有卡片共用一个隐藏类。
// uRSSI、uPHY、rUI 各自往里写的顺序不同，按需追加的话每张卡片形状不一，rUI 逐卡读缓存会退化成超多态。
// 数值键初值 -1、字符串键 undefined：保证第一帧的“有没有变”判断一定成立
const GC = { bD: undefined, bDPct: undefined, bDSpk: undefined, bDVal: undefined, bU: undefined, bUPct: undefined, bUSpk: undefined, bUVal: undefined, dBox: undefined, dBoxBar: undefined, dBoxPct: undefined, dBoxVol: undefined, devIntro: undefined, enh: undefined, info: undefined, ipNode: undefined, logo: undefined, rBox: undefined, rBoxBar: undefined, rBoxDn: undefined, rBoxPort: undefined, rBoxUp: undefined, rssiNode: undefined, rtPct: undefined, speed: undefined, timeNode: undefined, upBar: undefined, upBox: undefined, upPct: undefined, upVol: undefined, viaNode: undefined, zBadge: undefined,
  kU: -1, kB: -1, kD: -1, kPU: -1, kPD: -1, rU: -1, rD: -1, kOn: -1, vIU: -1, vOU: -1, vID: -1, vOD: -1, qU: -1, qD: -1, zK: -1, kC: undefined, kCol: undefined, pt: undefined, spU: undefined, spD: undefined, sv: undefined, rv: undefined, vis: 1 };
const tN = e => e.firstChild || e.appendChild(document.createTextNode(''));
let _io = null;
      function getSpark(ringArr, headIdx, maxVal) { // 16 项展开直喂 fromCharCode：免中间 Uint16Array 与临时变量；v ≤ maxVal 故无需 Math.min，非零至少画一格用 || 1（1/2/3 是拦截、漫游、异常的哨兵值，按无流量画）
        const k = 7 / maxVal;
        let v;
        return String.fromCharCode(
          (v = ringArr[(headIdx - 15) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 14) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 13) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 12) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 11) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 10) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 9) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 8) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 7) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 6) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 5) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 4) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 3) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 2) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[(headIdx - 1) & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1),
          (v = ringArr[headIdx & 31]) < 4 ? 32 : 9601 + (((v * k) | 0) || 1)
        );
      }
  // ---- 图标 ----
      // Wi-Fi 信号图标：RSSI 越强，图形越饱满；极差时换成带 ! ? ✖ 的告警样式：圆点环偏左，右侧挂一个符号
      const gWSvg = r => {
        const c = r > -24 ? '#4caf50' : r > -35 ? '#9c27b0' : '#0059fa';
        if (r >= -40) return `<svg viewBox="0 0 100 100" width="45" height="45"><path d="M 50,85 L 10,35 A 65,65 0 0,1 90,35 Z" fill="${c}"/></svg>`;
        if (r >= -45) return `<svg viewBox="0 0 100 100" width="45" height="45"><path d="M 50,85 L 10,35 A 65,65 0 0,1 90,35 Z" fill="#e0e0e0"/><path d="M 50,85 L 18,45 A 50,50 0 0,1 82,45 Z" fill="${c}"/></svg>`;
        if (r >= -49) return `<svg viewBox="0 0 100 100" width="45" height="45"><path d="M 50,85 L 10,35 A 65,65 0 0,1 90,35 Z" fill="#e0e0e0"/><path d="M 50,85 L 23,51 A 43,43 0 0,1 77,51 Z" fill="${c}"/></svg>`;
        if (r >= -55) return `<svg viewBox="0 0 100 100" width="45" height="45"><circle cx="50" cy="80" r="9" fill="${c}"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/></svg>`;
        if (r >= -60) return `<svg viewBox="0 0 100 100" width="45" height="45"><circle cx="50" cy="80" r="9" fill="${c}"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/></svg>`;
        if (r >= -67) return `<svg viewBox="0 0 100 100" width="45" height="45"><circle cx="50" cy="80" r="9" fill="${c}"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/></svg>`;
        if (r >= -70) return `<svg viewBox="0 0 100 100" width="45" height="45"><circle cx="50" cy="80" r="7" fill="none" stroke="#ff9800" stroke-width="5"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/></svg>`;
        if (r >= -74) return `<svg viewBox="0 0 100 100" width="45" height="45"><g transform="translate(-15, 0)"><circle cx="50" cy="80" r="7" fill="none" stroke="#ffb300" stroke-width="5"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/></g><text x="70" y="86" fill="#ffb300" font-weight="900" font-size="48" font-family="sans-serif">!</text></svg>`;
        if (r >= -77) return `<svg viewBox="0 0 100 100" width="45" height="45"><g transform="translate(-15, 0)"><circle cx="50" cy="80" r="7" fill="none" stroke="#ff4c00" stroke-width="5"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/></g><text x="70" y="86" fill="#ff4c00" font-weight="900" font-size="48" font-family="sans-serif">!</text></svg>`;
        if (r >= -84) return `<svg viewBox="0 0 100 100" width="45" height="45"><g transform="translate(-15, 0)"><circle cx="50" cy="80" r="7" fill="none" stroke="#ff4c00" stroke-width="5"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#e0e0e0" stroke-width="7" stroke-linecap="round"/></g><text x="65" y="86" fill="#ff4c00" font-weight="900" font-size="44" font-family="sans-serif">?</text></svg>`;
        return `<svg viewBox="0 0 100 100" width="45" height="45"><g transform="translate(-15, 0)"><circle cx="50" cy="80" r="7" fill="none" stroke="#ff4c00" stroke-width="5"/><path d="M 30,58 A 28,28 0 0,1 70,58" fill="none" stroke="#ff4c00" stroke-width="7" stroke-linecap="round" opacity="0.3"/><path d="M 12,38 A 54,54 0 0,1 88,38" fill="none" stroke="#ff4c00" stroke-width="7" stroke-linecap="round" opacity="0.3"/></g><text x="65" y="80" fill="#ff4c00" font-weight="900" font-size="35" font-family="sans-serif">✖</text></svg>`;
      };
      // 有线口图标：7 档完整 SVG 启动时预拼进常量查表；按协商速率档位选择，档位 4 是带金色引脚的高速口
      const PSVG = [
        `<img src="https://greasyfork.s3.us-east-2.amazonaws.com/pdcy1uwpyn2g8l1vw4mgtlj0cww4" width="45" height="45">`,
        ...['#E7B05C', '#5394CC', '#4CAF50'].map(c => `<svg viewBox="0 0 100 100" width="45" height="45" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(180 50 50)"><path d="M18 82V36Q18 32 22 32H28V24Q28 20 32 20H38V14Q38 10 42 10H58Q62 10 62 14V20H68Q72 20 72 24V32H78Q82 32 82 36V82Q82 86 78 86H22Q18 86 18 82Z" fill="${c}" fill-opacity=".10" stroke="${c}" stroke-width="4" stroke-linejoin="round"/><g stroke="${c}" stroke-width="3.2" stroke-linecap="round"><path d="M31 54V76"/><path d="M36.5 54V76"/><path d="M42 54V76"/><path d="M47.5 54V76"/><path d="M53 54V76"/><path d="M58.5 54V76"/><path d="M64 54V76"/><path d="M69.5 54V76"/></g></g></svg>`),
        `<svg viewBox="0 0 100 100" width="45" height="45"><rect x="15" y="15" width="70" height="65" rx="5" fill="#cfd8dc" stroke="#90a4ae" stroke-width="4"/><path d="M 25,25 L 75,25 L 75,60 L 60,60 L 60,75 L 40,75 L 40,60 L 25,60 Z" fill="#263238"/><g fill="#ffca28"><rect x="30" y="25" width="2.5" height="18"/><rect x="35" y="25" width="2.5" height="18"/><rect x="40" y="25" width="2.5" height="18"/><rect x="45" y="25" width="2.5" height="18"/><rect x="52.5" y="25" width="2.5" height="18"/><rect x="57.5" y="25" width="2.5" height="18"/><rect x="62.5" y="25" width="2.5" height="18"/><rect x="67.5" y="25" width="2.5" height="18"/></g><circle cx="21" cy="73" r="3.5" fill="#4caf50"/><circle cx="79" cy="73" r="3.5" fill="#ffb300"/></svg>`,
        ...['#5394CC', '#9C27B0'].map(c => `<svg viewBox="0 0 100 100" width="45" height="45" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="24" width="80" height="52" rx="4" fill="${c}" fill-opacity=".10" stroke="${c}" stroke-width="4"/><path d="M18 32H38V38H62V32H82V68H65V62H35V68H18Z" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/><path d="M27 43H73M27 50H73M27 57H73" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" opacity=".55"/></svg>`)
      ];
      const gPSvg = s => PSVG[s > 0 && s < 7 ? s : 0];
  // ---- 信号强度 / 有线口协商速率：写入设备卡片 ----
      function uRSSI(dL) { // dL：大包接口解析出的设备列表；不传则只刷新界面
        if (dL) dL.forEach(d => {
          let c, r;
          if (d.Active !== '1' || !(c = S.cls[nM(d.MACAddress)])) return;
          if (r = +d.Rssi) c.rssi = r;
          if (d.ParentDeviceMac) { c.via = d.ParentDeviceName; c.viaMac = d.ParentDeviceMac === '00:00:00:00:00:00' ? '' : d.ParentDeviceMac; }
        });
        if (!S.oDC) return;
        const fx = S.RSSI频率修正 || 0;
        for (const m in S.cls) {
          const cS = S.cls[m], it = S.oDC[m];
          if (!it) continue;
          const cache = it._gege ??= { ...GC };
          // 如果值没有返回的话，它会一直显示缓存的旧值。它是顺序本来就是这样子的，不是你专门做了一个防抖动。但是如果反之，为了避免显示缓存，要增加新的逻辑，那就不做。也就是说我们就是顺其自然，代码最简的思维：就是说如果没有新值就把旧值保留的逻辑，那也没有必要。
          // 不留废物变量：只用一次的内联，多次使用才起名；同等条件下 const 优于 let，let 只在写起来更方便或更快时用。
          // 我非常讨厌废物变量，也就是wasteful let 1.除非使用多次，否则可读性不构成任何加分项；我丝毫不在乎可读性，能内联就内联；你看我那么复杂的数学公式都宁可内联，而不是抽一条出来。
          // 在其他条件相同的情况下，个人审美认为const比let好。 // 当let对于写文章更方便或者性能更优时，那就用let，不一定非要遵守上面说的const。 // 无论是let还是const，我都不喜欢临时、中间、废物、未复用却为了“看上去有语义”的变量。
          // 顺带防教条审阅：现实里电脑的无线网卡和有线网卡根本是两块硬件、两个 MAC，不存在同 MAC 无线无缝切有线；也不写“擦旧节点名”之类临时搭桥的掩盖逻辑。能真正把问题解决才改，只图过渡的中间态一概不做——要么洗澡睡觉，要么醒着坐着玩电脑，别躺在被窝里玩平板两边都不图好。
          if (cS.via) (cache.viaNode ??= it.querySelector('.dev-ip').appendChild(Object.assign(document.createElement('span'), { className: 'gege-via' }))).textContent = cS.via;
          let rRs = cS.rssi;
          if (!rRs) continue;
          const lRs = cS.lRs ?? rRs;
          if ((((rRs > -24) !== (lRs > -24)) || ((rRs > -35) !== (lRs > -35)) || ((rRs > -41) !== (lRs > -41)) || ((rRs > -56) !== (lRs > -56))) && Math.abs(rRs - lRs) + (cS.dbC || 0) < 5) {
            rRs = lRs; cS.dbC = ((cS.dbC || 0) + 1) & 7;
          } else { cS.dbC = 0; cS.lRs = rRs; }
          const sv = gWSvg(rRs); // 没变就不重写 innerHTML，免得整棵 SVG 重新解析
          if ((cache.logo ??= it.querySelector('.dev-logo')) && cache.sv !== sv) { cache.sv = sv; cache.logo.style.background = 'none'; cache.logo.innerHTML = sv; }
          // 我当然知道这是一个经验公式，我自然也知道RSSI不能简单粗暴的算，哪怕公式中的参数是正确的。不是我不聪明，是因为在实践中，城市里面通常2.4G，它就是体验非常不好。所以将其设置为一个惩罚系数，总比拍脑袋的数字要好的多吧？
          // 针对不同情况进行不同的处理，也是公平的一部分：思政课本上面教过我们这个道理。同时个人认为工程上有个“不更坏原则”：一个东西就算不完美，但是它比之前的解决方案并没有显著更差的地方，权衡后并不能说它不好。主要是要比较这么一个“diff”；你不能因为一个化学学霸只辅导了你的化学，然后没有同时指出你物理作业的问题，就说不能合并这个PR。
          if ((cache.devIntro ??= it.querySelector('.dev-intro')) && (cache.rssiNode ??= cache.devIntro.querySelector('.gege-rssi'))) { const p = Math.round((cS.rssi - (cS.ifc === 'wl0' || cS.ifc === 'wl1' || cS.ifc === 'wlan0' || cS.ifc === 'wlan1' ? fx : 0)) * 1.6666666666666667 + 133.33333333333334); const h = `<span style="color:${p < 0 ? '#ff4c00' : 'inherit'}">${p}%</span>, ${cS.rssi}`; if (cache.rv !== h) { cache.rv = h; cache.rssiNode.innerHTML = h; } }
        }
      }
      function uPHY(dL) { // dL：vue_internet_ethport_data 解析出的网口列表；不传则只刷新界面
        if (dL) for (const m in S.cls) {
          const cS = S.cls[m];
          if (!/^eth\d+$/i.test(cS.ifc || '')) continue;
          cS.phy = +(dL.find(x => x.EthPortAliasName === 'LAN' + cS.ifc.slice(3) || x._InstID === cS.ifc)?.EthPortSpeed || 0);
        }
        if (!S.oDC) return;
        for (const m in S.cls) {
          const cS = S.cls[m], it = S.oDC[m];
          if (!it || !/^eth\d+$/i.test(cS.ifc || '')) continue;
          const cache = it._gege ??= { ...GC }, sv = gPSvg(cS.phy);
          if ((cache.logo ??= it.querySelector('.dev-logo')) && cache.sv !== sv) { cache.sv = sv; cache.logo.style.background = 'none'; cache.logo.innerHTML = sv; }
        }
      }
      async function fRSSI() {
        try { await getBigLan(); }
        catch (e) { console.warn("[哥哥科技] RSSI 拉取失败:", e.message); }
      }
      async function fPHY() {
        try { const r = await fetch(`/?_type=vueData&_tag=vue_internet_ethport_data&_=${Date.now()}`); if (r.ok) uPHY(parseXml(await r.text(), "OBJ_ETHPORT_INFO_ID")); }
        catch (e) { console.warn("[哥哥科技] PHY 拉取失败:", e.message); }
      }
  // ---- WAN 总速率曲线（环形缓冲 + canvas，可拖动缩放）----
      function 记总速率图(u, d) {
        u = u || 0; d = d || 0;
        if (!(S.总图点数 & 8191) && S.总图点数 && CONFIG.WAN速率序列自动导出) { wa ||= document.createElement('a'); const t = Date.now(); wu && URL.revokeObjectURL(wu); wa.href = wu = URL.createObjectURL(new Blob([`\uFEFF时间戳毫秒,${t}\n采样间隔秒,${window.gegeBActivated ? CONFIG.wanRefreshInterval : 3}\n上行bit/s,${S.总上行图.join()}\n下行bit/s,${S.总下行图.join()}`], {type: 'text/csv;charset=utf-8;'})); wa.download = `哥哥科技_WAN速率序列_${t}.csv`; wa.click(); }
        S.总上行图[S.总图点数 & 8191] = u; S.总下行图[S.总图点数 & 8191] = d; S.总图点数++; // 环形缓冲容量，必须是2的次方（下标用 & 取模）
        if (u > S.wMaxU) S.wMaxU = u; if (d > S.wMaxD) S.wMaxD = d;
        if (u > 0 && u < S.wMinU) S.wMinU = u; if (d > 0 && d < S.wMinD) S.wMinD = d;
      }
      // 创建（仅一次）曲线图容器并绑定拖动 / 缩放事件；初始位置和尺寸写在 CSS 里
      function 初始化总速率图(bd) {
        let box = bd._chart;
        if (box) return box;
        box = document.createElement('div'); box.id = 'gege-speed-chart';
        box.innerHTML = '<canvas></canvas><div class="gege-chart-head"><b data-gc="meta"></b><span data-gc="range"></span></div><div class="gege-chart-foot"><span class="gc-up" data-gc="up"></span><span class="gc-down" data-gc="down"></span><span class="gc-extra" data-gc="extra"></span></div><div class="gege-chart-resize" title="缩放"></div>';
        bd.appendChild(box); bd._chart = box;
        box._cv = box.querySelector('canvas'); box._cx = box._cv.getContext('2d'); box._mu = box._md = box._nu = box._nd = -1; box._lp = -1;
        box._gcMeta = box.querySelector('[data-gc="meta"]'); box._gcRange = box.querySelector('[data-gc="range"]'); box._gcUp = box.querySelector('[data-gc="up"]'); box._gcDown = box.querySelector('[data-gc="down"]'); box._gcExtra = box.querySelector('[data-gc="extra"]');
        // '拖动中' 移动整个图；'缩' 拖右下角缩放，缩放时用 rAF 合并重绘，避免一次 pointermove 画一次
        const 图表起手 = (e, 图表模式) => { e.preventDefault(); S.拖动图表 = { 图表模式, x: e.clientX, y: e.clientY, l: box.offsetLeft, t: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight }; box.setPointerCapture?.(e.pointerId); };
        box.addEventListener('pointerdown', e => { if (!e.target.classList.contains('gege-chart-resize')) 图表起手(e, '拖动中'); });
        box.querySelector('.gege-chart-resize').addEventListener('pointerdown', e => 图表起手(e, '缩'));
        box.addEventListener('pointermove', e => {
          const g = S.拖动图表; if (!g) return;
          if (g.图表模式 === '拖动中') { box.style.left = (g.l + e.clientX - g.x) + 'px'; box.style.top = (g.t + e.clientY - g.y) + 'px'; } // 只挪位置，画布内容不变，不重画
          else { box.style.width = Math.max(260, g.w + e.clientX - g.x) + 'px'; box.style.height = Math.max(88, g.h + e.clientY - g.y) + 'px';
            if (!S.图表待画) { S.图表待画 = 1; requestAnimationFrame(() => { S.图表待画 = 0; 画总速率图(bd); }); } }
        });
        box.addEventListener('pointerup', () => S.拖动图表 = null); box.addEventListener('pointercancel', () => S.拖动图表 = null); box.addEventListener('lostpointercapture', () => S.拖动图表 = null);
        return box;
      }
      let _gcVal = new Float64Array(4096), _gcIdx = new Int32Array(4096); // 复用的分桶暂存缓冲（每桶存 upMin/upMax/dnMin/dnMax），把 3 遍 8000 点扫描融合成 1 遍
      const DASH_4 = [4, 4], DASH_0 = [];
      function 画总速率图(bd) {
        const box = 初始化总速率图(bd), W = box.clientWidth | 0, H = box.clientHeight | 0, R = window.devicePixelRatio || 1;
        if (W < 40 || H < 40) return;
        const gw = W - 42, n = Math.min(S.总图点数, 8000), bins = Math.max(1, Math.min(n, gw));
        // 文字：采样信息、峰谷值、最新值、均值
        tN(box._gcMeta).nodeValue = `采样:${window.gegeBActivated ? CONFIG.wanRefreshInterval : 3}s  点:${S.总图点数}`;
        if (box._mu !== S.wMaxU || box._md !== S.wMaxD || box._nu !== S.wMinU || box._nd !== S.wMinD) {
          box._mu = S.wMaxU; box._md = S.wMaxD; box._nu = S.wMinU; box._nd = S.wMinD;
          tN(box._gcRange).nodeValue = box._gcRange.title = `峰↑${fBy(S.wMaxU)} ↓${fBy(S.wMaxD)}  谷↑${S.wMinU < Infinity ? fBy(S.wMinU) : '--'} ↓${S.wMinD < Infinity ? fBy(S.wMinD) : '--'}`;
        }
        tN(box._gcUp).nodeValue = `发 ${n ? fBy(S.总上行图[(S.总图点数 - 1) & 8191]) : fBy(0)}`; // 每次采样几乎都变，直接写
        tN(box._gcDown).nodeValue = `收 ${n ? fBy(S.总下行图[(S.总图点数 - 1) & 8191]) : fBy(0)}`;
        if (box._cv.width !== (W * R | 0) || box._cv.height !== (H * R | 0)) { box._cv.width = W * R | 0; box._cv.height = H * R | 0; box._cv.style.width = '100%'; box._cv.style.height = '100%'; }
        else if (box._lp >= 0 && n > bins && S.总图点数 - box._lp < n / bins) return; // 满点后按像素桶降频重绘折线，文字照常每帧更新
        box._lp = S.总图点数;
        const x = box._cx; x.setTransform(R,0,0,R,0,0); x.clearRect(0,0,W,H);
        // 绘图区边距，以及可见数据的范围；顺便统计纵轴上限与平均值
        const st = S.总图点数 - n; let ym = 1, su = 0, sd = 0;
        if (n > bins) {
          if (_gcVal.length < (bins << 2)) { _gcVal = new Float64Array(bins << 2); _gcIdx = new Int32Array(bins << 2); }
          const sp = n / bins + 1e-9;
          let a = 0;
          for (let q = 0; q < bins; q++) {
            let z = (q + 1) * sp | 0; if (z <= a) z = a + 1;
            let mnu = S.总上行图[(st + a) & 8191], mxu = mnu, miu = a, mau = a, mnd = S.总下行图[(st + a) & 8191], mxd = mnd, mid = a, mad = a;
            su += mnu; sd += mnd;
            for (let k = a + 1; k < z; k++) {
              const u = S.总上行图[(st + k) & 8191], d = S.总下行图[(st + k) & 8191];
              su += u; sd += d;
              if (u < mnu) { mnu = u; miu = k; } else if (u > mxu) { mxu = u; mau = k; }
              if (d < mnd) { mnd = d; mid = k; } else if (d > mxd) { mxd = d; mad = k; }
            }
            if (mxu > ym) ym = mxu; if (mxd > ym) ym = mxd;
            _gcVal[q << 2] = mnu; _gcVal[(q << 2) + 1] = mxu; _gcVal[(q << 2) + 2] = mnd; _gcVal[(q << 2) + 3] = mxd;
            _gcIdx[q << 2] = miu; _gcIdx[(q << 2) + 1] = mau; _gcIdx[(q << 2) + 2] = mid; _gcIdx[(q << 2) + 3] = mad;
            a = z;
          }
        } else {
          for (let k = 0; k < n; k++) { const u = S.总上行图[(st + k) & 8191], d = S.总下行图[(st + k) & 8191]; if (u > ym) ym = u; if (d > ym) ym = d; su += u; sd += d; }
        }
        // 底板与边框；虚线网格横 5 条、竖 7 条，合成一条路径一次描边（比逐条描边省 CPU，交叉点不再叠色加深）
        x.fillStyle = 'rgba(255,255,255,.58)'; x.strokeStyle = 'rgba(0,89,250,.88)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect ? x.roundRect(.5,.5,W-1,H-1,8) : x.rect(.5,.5,W-1,H-1); x.fill(); x.stroke();
        x.setLineDash(DASH_4); x.strokeStyle = 'rgba(0,89,250,.45)'; x.lineWidth = 1;
        x.beginPath();
        for (let i = 5; i--; ) { x.moveTo(34, 20 + (H - 45) * i * .25); x.lineTo(W - 8, 20 + (H - 45) * i * .25); }
        for (let i = 7; i--; ) { x.moveTo(34 + gw * i / 6, 20); x.lineTo(34 + gw * i / 6, H - 25); }
        x.stroke();
        x.setLineDash(DASH_0);
        tN(box._gcExtra).nodeValue = `均↑${fBy(n ? (n === 8000 ? su * .000125 : su / n) : 0)} ↓${fBy(n ? (n === 8000 ? sd * .000125 : sd / n) : 0)}`;
        if (!n) return;
        const sx = n > 1 ? gw / (n - 1) : 0, x0 = n > 1 ? 34 : 34 + gw, ky = (H - 45) / ym, yb = H - 25;
        x.lineWidth = 2.4;
        // 画一条曲线。点数多于横向像素时按“桶”抽样：每个桶只保留最小值和最大值，按时间先后连接，既不丢尖峰也不糊成一团
        if (n > bins) {
          for (let line = 0; line < 2; line++) {
            x.strokeStyle = line ? '#006400' : '#ff1b00'; x.beginPath();
            for (let q = 0; q < bins; q++) {
              const o = (q << 2) + (line << 1), mi = _gcIdx[o], ma = _gcIdx[o + 1];
              if (mi <= ma) { q ? x.lineTo(x0 + sx * mi, yb - _gcVal[o] * ky) : x.moveTo(x0 + sx * mi, yb - _gcVal[o] * ky); if (ma !== mi) x.lineTo(x0 + sx * ma, yb - _gcVal[o + 1] * ky); }
              else { q ? x.lineTo(x0 + sx * ma, yb - _gcVal[o + 1] * ky) : x.moveTo(x0 + sx * ma, yb - _gcVal[o + 1] * ky); x.lineTo(x0 + sx * mi, yb - _gcVal[o] * ky); }
            }
            x.stroke();
          }
        } else {
          for (let line = 0; line < 2; line++) {
            x.strokeStyle = line ? '#006400' : '#ff1b00'; x.beginPath();
            for (let k = 0; k < n; k++) k ? x.lineTo(x0 + sx * k, yb - (line ? S.总下行图 : S.总上行图)[(st + k) & 8191] * ky) : x.moveTo(x0 + sx * k, yb - (line ? S.总下行图 : S.总上行图)[(st + k) & 8191] * ky);
            x.stroke();
          }
        }
      }

  // ---[8]------------------------ 看板渲染 renderUI（看板 + 设备卡片）------------------------
  //   每个采样帧调用一次，分三步：
  //   1) 汇总各设备流量、生成存档快照、检查是否该预警 / 结算
  //   2) 建立并挂载看板（#zte-geek-board），重建「MAC → 卡片」索引
  //   3) 在 requestAnimationFrame 里统一写 DOM：先写看板文字，再逐张刷新设备卡片，最后画曲线图
  function rUI(wU, wD, sU, sD, cI, cArr) {
    // ---- 1. 汇总 ----
    // “周期流量”= 官方累计值 − 基线；“会话流量”= 官方累计值 − 会话原点。
    // readSaveData = 2 时高精统计按周期口径（跨会话延续），其余模式按本次会话口径。
    // hp*：高精之和（含已下线设备）；curHp*：仅在线设备；ab*：“当前总计”（官方累计之和）；tot_cU：周期上行之和（上行占比分母）；tOD：在线官方下行之和（下行占比分母）
    const dv = S.rTick === 1 ? {} : null; // 快照只在存档和结算的那一帧才有人读，其余帧不造
    let tOD = 0, hpU = 0, hpD = 0, abU = 0, abD = 0, curHpU = 0, curHpD = 0, tot_cU = 0;
    for (const k in S.cls) {
      const s = S.cls[k], cC = cI[k];
      tot_cU += (s.qU = s.lU > s.uB ? s.lU - s.uB : 0);
      s.qD = s.lD > s.dB ? s.lD - s.dB : 0;
      if (CONFIG.readSaveData === 2) {
        hpU += s.qU; hpD += s.qD;
        if (cC) { curHpU += s.qU; curHpD += s.qD; tOD += cC.offDn || 0; }
        abU += s.lU > s.oU ? s.lU - s.oU : 0;
        abD += s.lD > s.oD ? s.lD - s.oD : 0;
      } else {
        hpU += s.lU > s.oU ? s.lU - s.oU : 0; hpD += s.lD > s.oD ? s.lD - s.oD : 0;
        if (cC) { curHpU += s.lU > s.oU ? s.lU - s.oU : 0; curHpD += s.lD > s.oD ? s.lD - s.oD : 0; tOD += cC.offDn || 0; }
        abU += s.lU; abD += s.lD;
      }
      s.hU[s.hIdx = (s.hIdx + 1) & 31] = cC ? cC.upRate : 0; s.hD[s.hIdx] = cC ? cC.dnRate : 0; // 火花线的 32 点环形缓冲：写入本帧速率（下线设备记 0）
      if (dv) dv[k] = {
        up: s.qU, down: s.qD,
        integral_up: s.intUp || 0,
        integral_down: s.intDn || 0,
        status: cC ? (CONFIG.portMap[cC.iface] || cC.iface || "未知接口") : (s.haOff > 0 ? (CONFIG.portMap[s.ifc] || s.ifc || "未知接口") : "下线"),
        name: cC?.name || s.name || k, ip: s.ip,
        raw_up: cC?.offUp || 0, raw_down: cC?.offDn || 0,
        rssi: s.rssi, via: s.via, via_mac: s.viaMac
      };

      /* ⚠️ 需要使用 HA 快速上线下线报告的用户，请删除该注释以启用该功能。
      try {
        if (S.cSnap) {
          if (CONFIG.盲漫游 === 1) {
            if (cC) {
              if (s.haOff === 0 || (s.haOff === undefined && !S.cSnap.devices?.[k])) {
                GM_setValue('ha_presence', { timestamp: Date.now(), devices: { [k]: { name: cC.name || s.name || k, ip: s.ip, status: "上线" } } });
                s.haOff = undefined;
              } else if (s.haOff > 0) s.haOff = undefined;
            } else if (s.haOff > 0) {
              if (Date.now() >= s.haOff) {
                GM_setValue('ha_presence', { timestamp: Date.now(), devices: { [k]: { name: s.name || k, ip: s.ip, status: "下线" } } });
                s.haOff = 0;
              }
            } else if (s.haOff === undefined) {
              GM_setValue('ha_presence', { timestamp: Date.now(), devices: { [k]: { name: s.name || k, ip: s.ip, status: "下线" } } });
              s.haOff = 0;
            }
          } else {
            if (cC) {
              if (s.haOff === 0 || (s.haOff === undefined && !S.cSnap.devices?.[k])) {
                GM_setValue('ha_presence', { timestamp: Date.now(), devices: { [k]: { name: cC.name || s.name || k, ip: s.ip, status: "上线" } } });
                s.haOff = undefined;
              } else if (s.haOff > 0) s.haOff = undefined;
            } else if (s.haOff === undefined) {
              s.haOff = Date.now() + 300000;
            } else if (s.haOff > 0 && Date.now() >= s.haOff) {
              GM_setValue('ha_presence', { timestamp: Date.now(), devices: { [k]: { name: s.name || k, ip: s.ip, status: "下线" } } });
              s.haOff = 0;
            }
          }
        }
      } catch(e) { console.warn("[哥哥科技] HA上下线事件写入失败:", e); }
      */
    }
    if (CONFIG.readSaveData === 2 && S.snap?.devices) for (const k in S.snap.devices) if (!S.cls[k]) {
      const d = S.snap.devices[k];
      hpU += d.up || 0; hpD += d.down || 0;
      if (dv) dv[k] = d;
    }
    if (dv) S.cSnap = {
        timestamp: Date.now(),
        global: {
            wan_up: S.wTotUp, wan_down: S.wTotDn,
            lan_integral_up: S.lTotUp, lan_integral_down: S.lTotDn,
            lan_high_up: hpU, lan_high_down: hpD,
            lan_off_up: abU, lan_off_down: abD
        },
        devices: dv
    };
    // ---- 存档、预警、结算（只在 rTick === 1 的帧做）----
    if (typeof GM_setValue !== 'undefined' && S.rTick === 1) {
        S.haTick = (S.haTick + 1) & 7;
        if (S.haTick === 1) {
            try { S.cSnap.wc_up = WC.u; S.cSnap.wc_down = WC.d; GM_setValue('ha_snapshot', S.cSnap); } catch(e) { console.warn(e); }}
        const nowMs = Date.now();
        if (nowMs >= S.Force_MS && !S._RST) {
            doSettle(nowMs);
        } else if (nowMs >= S.Warn_MS && S.bd && !document.getElementById('gb-w-bnr')) { // 预警横幅：统计周期即将结束
            const bn = document.createElement('div'); bn.id = 'gb-w-bnr';
            bn.style.cssText = 'background:#fff3cd;color:#856404;padding:10px 15px;margin-bottom:10px;border-radius:6px;border-left:5px solid #ffc107;font-weight:bold;font-size:13px;display:flex;justify-content:space-between;align-items:center;width:100%;box-sizing:border-box;';
            bn.innerHTML = `<span> 统计周期即将结束，流量将在跨越执行时间时自动清零备份。</span><button id="gb-f-btn" style="background:#ffc107;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-weight:bold;color:#333;">立即导出并清零</button>`;
            S.bd.insertBefore(bn, S.bd.firstChild);
            bn.querySelector('#gb-f-btn').onclick = () => doSettle(Date.now());
        }
    }

    // ---- 内外网比（每 8 帧刷新一次）----
    S.rTick = (S.rTick + 1) & 7;
    if (S.rTick === 1 || !S.cRT) {
      // 最近 8 帧（8 × 采样周期秒）内 WAN 累计量的增量 → 平均速率，供火花线定标
      // 火花线只是视觉 UI，不影响任何真实流量统计，本质属于视觉/文字功夫，不做“刷新间隔设成小于 1 秒”的防呆，坚决保留位运算 << 3；下面比值同理坚守 | 0，不换 Math.floor
      // 这是V8/JIT，不是AOT！我是极端性能主义！
      const wi = (window.gegeBActivated ? CONFIG.wanRefreshInterval : 3) << 3;
      S.aWu = (S.wTotUp - (S.lwTU || S.wTotUp)) / wi; S.lwTU = S.wTotUp; S.aWd = (S.wTotDn - (S.lwTD || S.wTotDn)) / wi; S.lwTD = S.wTotDn;
        if (S.hasW2) { // 双 WAN：主线 / 次线的流量倍数（这个分支更新缓存）
            const fR = (r) => r === Infinity ? '∞' : r > 1 ? `${((r = (r * 100 + .5) | 0) / 100) | 0}${P2[r % 100]}x` : (r * 100).toPrecision(3) + '%';
            S.cRT = `<span style="font-weight: bold;"><span class="c-up">${fR(S.w2TotUp > 0 ? (S.wTotUp / S.w2TotUp) : (S.wTotUp > 0 ? Infinity : 0))}</span>，<span class="c-down">${fR(S.w2TotDn > 0 ? (S.wTotDn / S.w2TotDn) : (S.wTotDn > 0 ? Infinity : 0))}</span></span>`;
        } else { // 单 WAN：LAN 总量 / WAN 总量。WAN 基准取逻辑 WAN 积分与物理口积分的平均（只有一个有数据就用那一个）
            let rUp = calcStageRatio((Phys.tU + S.wTotUp) / ((Phys.tU > 0) + (S.wTotUp > 0)) || 0, S.lTotUp, hpU), rDn = calcStageRatio((Phys.tD + S.wTotDn) / ((Phys.tD > 0) + (S.wTotDn > 0)) || 0, S.lTotDn, hpD);
            S.cRT = `<span style="font-weight: bold;"><span style="color: ${rUp > 1.5 ? '#ff4c00' : (rUp > 1.15 ? '#FF9800' : '#4CAF50')};">${((rUp = (rUp * 1e4 + .5) | 0) / 100) | 0}${P2[rUp % 100]}%</span>，<span style="color: ${rDn > 1.5 ? '#ff4c00' : (rDn > 1.15 ? '#FF9800' : '#4CAF50')};">${((rDn = (rDn * 1e4 + .5) | 0) / 100) | 0}${P2[rDn % 100]}%</span></span>`;
        }
        if (S.bd?._g['gb-ratio-display']) S.bd._g['gb-ratio-display'].innerHTML = S.cRT; // 第一帧看板还没建，跳过；开头那几帧的比值本来也没意义，等一个中长周期以后再开始显示是设计的一部分，并非bug或不合理。
    }
    let bd = S.bd; // 面板重建 (bVD 整体 innerHTML) 会把看板摘下来，节点本身留着，下面的挂载逻辑会接回新锚点；一次性显示的外网计数器行、图表位置、冻结状态都靠它保留
    if (!bd) {
      bd = S.bd = document.createElement('div');
      bd.id = 'zte-geek-board';

    // 三种看板布局，行里的 id 是写看板文字时 bd._g 的索引，改名需同步。
        bd.innerHTML = (CONFIG.uiLayout === 1 ? // 紧凑版 (驾驶舱)
            `
                <div class="geek-row"><span class="geek-label">WAN口速率</span><div class="geek-val-box" style="position:relative;"><span class="c-up geek-fixed-width" id="gb-wan-up-bytes"></span><span class="c-down geek-fixed-width" id="gb-wan-down-bytes"></span><span style="margin-left: 5px;"><span class="c-up" id="gb-wan-up-bps"></span> | <span class="c-down" id="gb-wan-down-bps"></span></span><div id="gb-pwan-vol-container" style="display:none; position:absolute; left:clamp(450px, 60%, 700px); color:#333; white-space:nowrap; flex-direction:column; line-height:1.2; top:-4px;"><span style="font-weight:bold;">副WAN总：<span class="c-up" id="gb-pwan-tot-up"></span> | <span class="c-down" id="gb-pwan-tot-down"></span></span><span style="font-size:12px; font-weight:normal; color:#666;">0补偿：<span id="gb-pwan-zero-up"></span>，<span id="gb-pwan-zero-down"></span>｜<span id="gb-pwan-zero-up-cnt"></span>，<span id="gb-pwan-zero-down-cnt"></span></span></div></div><div class="geek-right-box" style="font-weight: normal; color: #666;"><span style="color: #333;">0估算：</span><span id="gb-wan-zero-up"></span>，<span id="gb-wan-zero-down"></span>｜<span id="gb-wan-zero-up-cnt"></span>，<span id="gb-wan-zero-down-cnt"></span></div></div>
                <div class="geek-row"><span class="geek-label">局域网代数和</span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-lan-up-bytes"></span><span class="c-down geek-fixed-width" id="gb-lan-down-bytes"></span><span id="gb-pwan-bps-container" style="display:none; margin-left: 5px;"><span class="c-up" id="gb-pwan-bps-up"></span> | <span class="c-down" id="gb-pwan-bps-down"></span></span></div><div class="geek-right-box">实时占比：<span class="c-up" id="gb-perc-up"></span> | <span class="c-down" id="gb-perc-down"></span></div></div>
                <div class="geek-row"><span class="geek-label">LAN：<span id="gege-pin-btn" class="gege-pin" title="冻结窗格">📌</span></span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-lan-up-vol"></span><span class="c-down geek-fixed-width" id="gb-lan-down-vol"></span><span style="font-weight: bold; margin-left: 5px;">WAN总计：<span class="c-up" id="gb-wan-up-vol"></span> | <span class="c-down" id="gb-wan-down-vol"></span></span></div><div class="geek-right-box">在线高精：<span style="color:#FF6700;" id="gb-cur-up-vol"></span> | <span style="color:#18A058;" id="gb-cur-down-vol"></span></div></div>
                <div class="geek-row"><span class="geek-label">高精流量统计 -></span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-int-up-vol"></span><span class="c-down geek-fixed-width" id="gb-int-down-vol"></span><span style="font-weight: normal; margin-left: 5px; color:#666;">${S.hasW2?'主次网比':'内外网比'}：<span id="gb-ratio-display"></span></span></div><div class="geek-right-box" style="color: #666;">当前总计：<span style="color:#FF6700;" id="gb-abs-up-vol"></span> | <span style="color:#18A058;" id="gb-abs-down-vol"></span></div></div>`
        : CONFIG.uiLayout === 2 ? // 平铺版 (报表流)
            `
                <div class="geek-row"><span class="geek-label">WAN口速率</span><div class="geek-val-box" style="position:relative;"><span class="c-up geek-fixed-width" id="gb-wan-up-bytes"></span><span class="c-down geek-fixed-width" id="gb-wan-down-bytes"></span><span id="gb-pwan-vol-container" style="display:none; position:absolute; left:clamp(450px, 60%, 700px); color:#333; font-weight:bold; white-space:nowrap;">副WAN总：<span class="c-up" id="gb-pwan-tot-up"></span> | <span class="c-down" id="gb-pwan-tot-down"></span></span></div><div class="geek-right-box"><span class="c-up" id="gb-wan-up-bps"></span> | <span class="c-down" id="gb-wan-down-bps"></span></div></div>
                <div class="geek-row"><span class="geek-label">局域网代数和</span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-lan-up-bytes"></span><span class="c-down geek-fixed-width" id="gb-lan-down-bytes"></span><span id="gb-pwan-bps-container" style="display:none; margin-left: 5px;"><span class="c-up" id="gb-pwan-bps-up"></span> | <span class="c-down" id="gb-pwan-bps-down"></span></span></div><div class="geek-right-box">实时占比：<span class="c-up" id="gb-perc-up"></span> | <span class="c-down" id="gb-perc-down"></span></div></div>
                <div class="geek-row"><span class="geek-label">LAN：<span id="gege-pin-btn" class="gege-pin" title="冻结窗格">📌</span></span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-lan-up-vol"></span><span class="c-down geek-fixed-width" id="gb-lan-down-vol"></span></div><div class="geek-right-box">在线高精：<span style="color:#FF6700;" id="gb-cur-up-vol"></span> | <span style="color:#18A058;" id="gb-cur-down-vol"></span></div></div>
                <div class="geek-row"><span class="geek-label">高精流量统计 -></span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-int-up-vol"></span><span class="c-down geek-fixed-width" id="gb-int-down-vol"></span></div><div class="geek-right-box" style="color: #666;">当前总计：<span style="color:#FF6700;" id="gb-abs-up-vol"></span> | <span style="color:#18A058;" id="gb-abs-down-vol"></span></div></div>
                <div class="geek-row"><span class="geek-label">WAN总计：</span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-wan-up-vol"></span><span class="c-down geek-fixed-width" id="gb-wan-down-vol"></span></div><div class="geek-right-box"><span style="font-weight: normal;">${S.hasW2?'主次网比':'内外网比'}：</span><span id="gb-ratio-display"></span></div></div>`
        : // 经典版 (0)
            `
                <div class="geek-row"><span class="geek-label">WAN口速率</span><div class="geek-val-box" style="position:relative;"><span class="c-up geek-fixed-width" id="gb-wan-up-bytes"></span><span class="c-down geek-fixed-width" id="gb-wan-down-bytes"></span><span id="gb-pwan-vol-container" style="display:none; position:absolute; left:clamp(450px, 60%, 700px); color:#333; font-weight:bold; white-space:nowrap;">副WAN总：<span class="c-up" id="gb-pwan-tot-up"></span> | <span class="c-down" id="gb-pwan-tot-down"></span></span></div><div class="geek-right-box"><span class="c-up" id="gb-wan-up-bps"></span> | <span class="c-down" id="gb-wan-down-bps"></span></div></div>
                <div class="geek-row"><span class="geek-label">局域网代数和</span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-lan-up-bytes"></span><span class="c-down geek-fixed-width" id="gb-lan-down-bytes"></span><span id="gb-pwan-bps-container" style="display:none; margin-left: 5px;"><span class="c-up" id="gb-pwan-bps-up"></span> | <span class="c-down" id="gb-pwan-bps-down"></span></span></div><div class="geek-right-box">实时占比：<span class="c-up" id="gb-perc-up"></span> | <span class="c-down" id="gb-perc-down"></span></div></div>
                <div class="geek-row"><span class="geek-label">LAN：<span id="gege-pin-btn" class="gege-pin" title="冻结窗格">📌</span></span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-lan-up-vol"></span><span class="c-down geek-fixed-width" id="gb-lan-down-vol"></span></div><div class="geek-right-box">WAN：<span class="c-up" id="gb-wan-up-vol"></span> | <span class="c-down" id="gb-wan-down-vol"></span></div></div>
                <div class="geek-row"><span class="geek-label">高精流量统计 -></span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-int-up-vol"></span><span class="c-down geek-fixed-width" id="gb-int-down-vol"></span></div><div class="geek-right-box" style="color: #666;">当前总计：<span style="color:#FF6700;" id="gb-abs-up-vol"></span> | <span style="color:#18A058;" id="gb-abs-down-vol"></span></div></div>`
        ) // 三种布局共有的附加行：物理网口、外网计数器
        + `<div class="geek-row" id="gb-phys-row" style="display:none; height:auto!important; flex-wrap:wrap;"><span class="geek-label" style="font-weight:normal; color:#666;">物理网口:</span><div class="geek-val-box" id="gb-phys-data" style="flex-wrap:wrap; font-size:13px; font-weight:normal;"></div></div>`
        + (CONFIG.外网计数器 !== 0 ? `<div class="geek-row" id="gb-wc-row" style="display:none;"><span class="geek-label">外网计数器</span><div class="geek-val-box"><span class="c-up geek-fixed-width" id="gb-wc-up"></span><span class="c-down geek-fixed-width" id="gb-wc-down"></span></div><div class="geek-right-box" style="font-weight:normal; color:#666;">积分精度<span id="gb-wc-src"></span>：<span class="c-up" id="gb-wc-pu"></span> | <span class="c-down" id="gb-wc-pd"></span></div></div>` : '');
        bd._g = Object.create(null); bd._n = new Float64Array(64).fill(-1); for (const e of bd.querySelectorAll('[id]')) bd._g[e.id] = e; // 看板只建一次，_g 索引节点，_n 用定长数值槽位做前置脏检查（未变时连字符串格式化一并跳过）
        const pinBtn = bd._g['gege-pin-btn'];
        if (pinBtn) {
            if (S.isPinned) {
                bd.classList.add('geek-frozen-pane');
                pinBtn.classList.add('active');
            }
            pinBtn.onclick = () => {
                S.isPinned = !S.isPinned;
                bd.classList.toggle('geek-frozen-pane', S.isPinned);
                pinBtn.classList.toggle('active', S.isPinned);
            };
        } }

    // ---- 2. 建立并挂载看板 ----
    // bVD 整体重写 innerHTML 后看板被摘下，在 rAF 内接回新锚点（排在 bVD 的 rAF 之后，避免刚挂上又被 innerHTML 摘掉）
    const iPO = (S.ol ||= document.getElementById('gege-global-overlay')) && S.ol.style.display === 'block';
    // 重建「MAC → 设备卡片」索引：原生页面从官方卡片的 .dev-number 文本里抠 MAC，自家面板直接读 data 属性
    requestAnimationFrame(() => {
      if (iPO) {
        const ac = document.getElementById('gege-board-anchor');
        if (ac && bd.nextSibling !== ac) ac.parentNode.insertBefore(bd, ac);
      }
      else {
        const mn = document.querySelector('.el-table') || document.querySelector('.config-item')?.closest('div') || document.querySelector('.main-content');
        if (mn && bd.parentNode !== mn.parentNode) mn.parentNode.insertBefore(bd, mn);
      }
      if (!S.oDC || S._domRebuilt || S._lastPanelState !== iPO) {
        S.oDC = Object.create(null);
        _io?.disconnect(); _io = null;
        if (!iPO) {
          for (const n of document.getElementsByClassName('config-item')) {
            const mM = n.getElementsByClassName('dev-number')[0]?.textContent.match(/([a-fA-F0-9]{2}[:-]){5}[a-fA-F0-9]{2}/);
            if (mM) S.oDC[mM[0].toLowerCase().replaceAll('-', ':')] = n;
          }
        } else {
          _io = new IntersectionObserver(es => {
            let hit = 0;
            for (const e of es) if (((e.target._gege ??= { ...GC }).vis = e.isIntersecting ? 1 : 0)) hit = 1;
            if (hit && S._lA) _paintCards(...S._lA);
          }, { root: S.ol, rootMargin: '200px 0px' });
          for (const n of S.ol.getElementsByClassName('gege-list-item')) {
            const m = n.getAttribute('data-gege-mac');
            if (m) { S.oDC[m] = n; _io.observe(n); }
          }
        }
        S._domRebuilt = false;
        S._lastPanelState = iPO;
        uRSSI(); uPHY();
      }
      // ---- 3. 统一写 DOM ----
      // 把汇总数据写进看板各个节点
      if (bd.parentNode) {
        const g = bd._g, bn = bd._n;
        if (bn[0] !== sU) { bn[0] = sU; tN(g['gb-lan-up-bytes']).nodeValue = `🔼 ${fB(sU)}`; }
        if (bn[1] !== sD) { bn[1] = sD; tN(g['gb-lan-down-bytes']).nodeValue = `🔽 ${fB(sD)}`; }
        if (bn[2] !== S.lTotUp) { bn[2] = S.lTotUp; tN(g['gb-lan-up-vol']).nodeValue = `🔼 ${fV(S.lTotUp)}`; }
        if (bn[3] !== S.lTotDn) { bn[3] = S.lTotDn; tN(g['gb-lan-down-vol']).nodeValue = `🔽 ${fV(S.lTotDn)}`; }
        if (bn[4] !== S.wTotUp) { bn[4] = S.wTotUp; tN(g['gb-wan-up-vol']).nodeValue = `🔼 ${fV(S.wTotUp)}`; }
        if (bn[5] !== S.wTotDn) { bn[5] = S.wTotDn; tN(g['gb-wan-down-vol']).nodeValue = `🔽 ${fV(S.wTotDn)}`; }
        if (bn[6] !== hpU) { bn[6] = hpU; tN(g['gb-int-up-vol']).nodeValue = `🔼 ${fV(hpU)}`; }
        if (bn[7] !== hpD) { bn[7] = hpD; tN(g['gb-int-down-vol']).nodeValue = `🔽 ${fV(hpD)}`; }
        if (bn[8] !== abU) { bn[8] = abU; tN(g['gb-abs-up-vol']).nodeValue = `🔼 ${fV(abU)}`; }
        if (bn[9] !== abD) { bn[9] = abD; tN(g['gb-abs-down-vol']).nodeValue = `🔽 ${fV(abD)}`; }
        // 实时占比：LAN 速率代数和 / 线路速率（取物理口与逻辑 WAN 中较大的）
        const kPU0 = (((sU * 1000) / (Math.max(Phys.wU || 0, wU || 0) || Infinity) || 0) + .5) | 0;
        if (bn[10] !== kPU0) { bn[10] = kPU0; tN(g['gb-perc-up']).nodeValue = `🔼 ${(kPU0 / 10) | 0}.${kPU0 % 10}%`; }
        const kPD0 = (((sD * 1000) / (Math.max(Phys.wD || 0, wD || 0) || Infinity) || 0) + .5) | 0;
        if (bn[11] !== kPD0) { bn[11] = kPD0; tN(g['gb-perc-down']).nodeValue = `🔽 ${(kPD0 / 10) | 0}.${kPD0 % 10}%`; }
        if (S.hasW2) { // 双 WAN：主行显示两条线路速率之和，副 WAN 单独列出
            const mC = bn[12] !== 2;
            if (mC || bn[13] !== wU || bn[15] !== S.w2U) { tN(g['gb-wan-up-bytes']).nodeValue = `🔼 ${fBy(wU + S.w2U)}`; if (mC || bn[13] !== wU) { bn[13] = wU; tN(g['gb-wan-up-bps']).nodeValue = `🔼 ${fB(wU)}`; } }
            if (mC || bn[14] !== wD || bn[16] !== S.w2D) { tN(g['gb-wan-down-bytes']).nodeValue = `🔽 ${fBy(wD + S.w2D)}`; if (mC || bn[14] !== wD) { bn[14] = wD; tN(g['gb-wan-down-bps']).nodeValue = `🔽 ${fB(wD)}`; } }
            // 副 WAN / 物理口的实时速率、累计流量
            if (g['gb-pwan-bps-container']) {
                if (bn[25] !== 1) g['gb-pwan-bps-container'].style.display = 'inline';
                if (mC || bn[15] !== S.w2U) { bn[15] = S.w2U; tN(g['gb-pwan-bps-up']).nodeValue = '🔼 ' + fB(S.w2U); }
                if (mC || bn[16] !== S.w2D) { bn[16] = S.w2D; tN(g['gb-pwan-bps-down']).nodeValue = '🔽 ' + fB(S.w2D); }
            }
            if (g['gb-pwan-vol-container']) {
                if (bn[25] !== 1) {
                    g['gb-pwan-vol-container'].style.display = 'flex';
                    if (g['gb-pwan-zero-up']) { // 物理口“0 补偿”只在单 WAN + 物理口接管时才有意义，这里是双 WAN 分支，所以恒为不显示
                        tN(g['gb-pwan-zero-up']).nodeValue = '';
                        tN(g['gb-pwan-zero-down']).nodeValue = '';
                        tN(g['gb-pwan-zero-up-cnt']).nodeValue = 0;
                        tN(g['gb-pwan-zero-down-cnt']).nodeValue = 0;
                    }
                }
                if (mC || bn[17] !== S.w2TotUp) { bn[17] = S.w2TotUp; tN(g['gb-pwan-tot-up']).nodeValue = '🔼 ' + fV(S.w2TotUp); }
                if (mC || bn[18] !== S.w2TotDn) { bn[18] = S.w2TotDn; tN(g['gb-pwan-tot-down']).nodeValue = '🔽 ' + fV(S.w2TotDn); }
            }
            bn[12] = 2; bn[25] = 1;
        } else if (CONFIG.lanPortMode !== 1 || !Phys.lT) { // 没有物理口数据：常规显示
            if (bn[12] !== 0 || bn[13] !== wU) { bn[13] = wU; tN(g['gb-wan-up-bytes']).nodeValue = `🔼 ${fB(wU)}`; tN(g['gb-wan-up-bps']).nodeValue = `🔼 ${fBy(wU)}`; }
            if (bn[12] !== 0 || bn[14] !== wD) { bn[14] = wD; tN(g['gb-wan-down-bytes']).nodeValue = `🔽 ${fB(wD)}`; tN(g['gb-wan-down-bps']).nodeValue = `🔽 ${fBy(wD)}`; }
            if (bn[25] !== 0) { if (g['gb-pwan-bps-container']) g['gb-pwan-bps-container'].style.display = 'none'; if (g['gb-pwan-vol-container']) g['gb-pwan-vol-container'].style.display = 'none'; bn[25] = 0; }
            bn[12] = 0;
        } else { // 有物理口数据：主位置换成字节率，物理口速率与积分由 fPP 另行写入
            if (bn[12] !== 1 || bn[13] !== wU) { bn[13] = wU; tN(g['gb-wan-up-bytes']).nodeValue = `🔼 ${fBy(wU)}`; tN(g['gb-wan-up-bps']).nodeValue = `🔼 ${fB(wU)}`; }
            if (bn[12] !== 1 || bn[14] !== wD) { bn[14] = wD; tN(g['gb-wan-down-bytes']).nodeValue = `🔽 ${fBy(wD)}`; tN(g['gb-wan-down-bps']).nodeValue = `🔽 ${fB(wD)}`; }
            bn[12] = 1;
        }
        if (g['gb-ratio-display']) { // 只有紧凑 / 平铺布局里才有这几个节点
          if (bn[19] !== curHpU) { bn[19] = curHpU; tN(g['gb-cur-up-vol']).nodeValue = `🔼 ${fV(curHpU)}`; }
          if (bn[20] !== curHpD) { bn[20] = curHpD; tN(g['gb-cur-down-vol']).nodeValue = `🔽 ${fV(curHpD)}`; }
          if (g['gb-wan-zero-up']) {
              if (bn[21] !== S.wZEU) { bn[21] = S.wZEU; tN(g['gb-wan-zero-up']).nodeValue = !S.wZEU ? '' : fSV(S.wZEU); }
              if (bn[22] !== S.wZED) { bn[22] = S.wZED; tN(g['gb-wan-zero-down']).nodeValue = !S.wZED ? '' : fSV(S.wZED); }
              if (bn[23] !== S.wZEUC) { bn[23] = S.wZEUC; tN(g['gb-wan-zero-up-cnt']).nodeValue = S.wZEUC || 0; }
              if (bn[24] !== S.wZEDC) { bn[24] = S.wZEDC; tN(g['gb-wan-zero-down-cnt']).nodeValue = S.wZEDC || 0; }
          }
        }
      }
      // 刷新每张设备卡片：在线时长 / 上行流量条 / 零估算角标 / 占比条 / 下行流量条 / 实时网速条。
      // 所有找到过的子节点都缓存在 it._gege 里；数值没变的文字不重写，减少 DOM 写入。
      // 百分比统一用“一位小数的整数键”（percent × 10 四舍五入）判断是否变化
      S._lA = [tot_cU, tOD, sU, sD, cArr];
      _paintCards(tot_cU, tOD, sU, sD, cArr);
      if (bd.parentNode) 画总速率图(bd); // 放在所有文字写完之后：读画布尺寸只触发一次排版
    });
  }

  function _paintCards(tot_cU, tOD, sU, sD, cArr) {
    const inv_tot_cU = tot_cU > 0 ? 100 / tot_cU : 0;
    const inv_tOD = tOD > 0 ? 100 / tOD : 0;
    const inv_sU = sU > 0 ? 100 / sU : 0;
    const inv_sD = sD > 0 ? 100 / sD : 0;
    // 火花线纵轴的下限：至少是 WAN 平均速率的一定比例，避免很小的流量被放大成满格
    const clU0 = Math.max(S.aWu * 0.1 || 0, 512000), clD0 = S.aWd * 0.125 || 0;
    for (let ci = 0; ci < cArr.length; ci++) {
      const cC = cArr[ci], cS = cC.s, it = S.oDC[cC.m];
      if (!it) continue;
      const cache = it._gege ??= { ...GC };
      if (!cache.vis) continue; // 屏幕外卡片跳过 DOM 写入；滚进视口±200px 时由 IntersectionObserver 触发补刷
      if (cS.onS > 0 && cache.kOn !== cS.onS && (cache.timeNode ??= it.querySelector('.gege-online-time'))) { cache.kOn = cS.onS; tN(cache.timeNode).nodeValue = fOT(cS.onS); }
      if ((cache.devIntro ??= it.querySelector('.dev-intro'))) { // 左栏：上行流量（官方值 | 积分值）与占比条
        if (!(cache.upBox ??= cache.devIntro.querySelector('.gege-up-box'))) {
          cache.upBox = document.createElement('div'); cache.upBox.className = 'gege-up-box';
          cache.upBox.innerHTML = `<div class="t-row c-up"><span>↑ <span class="v-vol"></span></span><span class="v-pct"></span></div><div class="zte-thin-bar"><div class="zte-thin-bar-inner up"></div></div>`;
          cache.devIntro.appendChild(cache.upBox);
        }
        if (cache.vIU !== cS.intUp || cache.vOU !== cC.offUp) { cache.vIU = cS.intUp; cache.vOU = cC.offUp; (cache.upVol ??= tN(cache.upBox.querySelector('.v-vol'))).nodeValue = fVD(cS.intUp, cC.offUp); }
        if (cache.kU !== ((cS.qU * inv_tot_cU * 10 + .5) | 0)) { cache.kU = (cS.qU * inv_tot_cU * 10 + .5) | 0; (cache.upPct ??= tN(cache.upBox.querySelector('.v-pct'))).nodeValue = `${(cache.kU / 10) | 0}.${cache.kU % 10}%`; (cache.upBar ??= cache.upBox.querySelector('.zte-thin-bar-inner')).style.transform = `scaleX(${cS.qU * inv_tot_cU > 100 ? 1 : cS.qU * inv_tot_cU * 0.01})`; }
      }
      if ((cache.info ??= it.querySelector('.info'))) { // 中栏：零估算角标、上下行占比条、下行流量
        if ((cache.ipNode ??= cache.info.querySelector('.dev-ip'))) {
          if (!(cache.zBadge ??= cache.ipNode.querySelector('.gege-zero-badge'))) {
            cache.zBadge = document.createElement('span'); cache.zBadge.className = 'gege-zero-badge gege-box';
            cache.ipNode.style.display = 'flex'; cache.ipNode.style.alignItems = 'baseline';
            cache.zBadge.style.cssText = 'color: #999; font-size: 11.5px; font-family: Consolas; margin-left: auto; margin-right: 5px;';
            cache.ipNode.appendChild(cache.zBadge);
          }
          // 零估算累计不足 6 次时不显示，避免偶发的起跳干扰观感
          if (cache.zK !== (cS.zUC + cS.zDC < 6 ? 0 : cS.zUC + cS.zDC)) { cache.zK = cS.zUC + cS.zDC < 6 ? 0 : cS.zUC + cS.zDC; tN(cache.zBadge).nodeValue = cache.zK < 6 ? "" : `[0估] ${!cS.zEU ? '' : fSV(cS.zEU)}，${!cS.zED ? '' : fSV(cS.zED)}｜${cS.zUC || 0},${cS.zDC || 0}`; }
        }
        if (!(cache.rBox ??= cache.info.querySelector('.gege-ratio-box'))) { // 第一次：隐藏官方多余的 IP / MAC 行，换成我们的占比盒
          Array.from(cache.info.querySelectorAll('.dev-ip:not(.gege-box *)')).slice(1).forEach(n => { n.style.display = 'none'; });
          cache.info.querySelectorAll('.dev-number:not(.gege-box *)').forEach(n => { n.style.display = 'none'; });
          cache.rBox = document.createElement('div'); cache.rBox.className = 'gege-ratio-box';
          cache.rBox.innerHTML = `<div class="gege-ratio-top"><span class="v-port"></span><span class="v-interval" style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-weight: normal; font-size: 12.5px; opacity: 0.75; letter-spacing: 0.5px;"><span class="c-up"></span><span style="color:#666; margin:0 3px;">，</span><span class="c-down"></span></span><span class="v-rt-pct"></span></div><div class="gege-ratio-bar"><div class="gege-ratio-bar-inner"></div></div>`;
          cache.info.appendChild(cache.rBox);
        }
        const pt = CONFIG.portMap[cC.iface] || cC.iface || "未知";
        if (cache.pt !== pt) { cache.pt = pt; (cache.rBoxPort ??= tN(cache.rBox.querySelector('.v-port'))).nodeValue = pt; }
        if (cache.qU !== cS.qU || cache.qD !== cS.qD) {
          if (cache.qU !== cS.qU) { cache.qU = cS.qU; (cache.rBoxUp ??= tN(cache.rBox.querySelector('.v-interval .c-up'))).nodeValue = fSV(cS.qU); }
          if (cache.qD !== cS.qD) { cache.qD = cS.qD; (cache.rBoxDn ??= tN(cache.rBox.querySelector('.v-interval .c-down'))).nodeValue = fSV(cS.qD); }
          const bR = (cS.qU + cS.qD) > 0 ? (cS.qU * 100 / (cS.qU + cS.qD)) : 0, kB = (bR * 10 + .5) | 0;
          let tC, tCol;
          if (CONFIG.calcMode === 1) { // 倍数模式：上行/下行；上传远大于下载时标红并加 ⚠️，下载远大于上传时显示“下行是上行的 N 倍”
            let rt = cS.qD > 0 ? (cS.qU / cS.qD) : (cS.qU > 0 ? Infinity : 0);
            if (rt > CONFIG.ratioExtremeUp) { tCol = '#ff4c00'; tC = rt === Infinity ? '∞⚠️' : `${((rt = (rt * 100 + .5) | 0) / 100) | 0}${P2[rt % 100]}⚠️`; }
            else if (rt > CONFIG.ratioWarnUp) { tCol = '#ff4c00'; tC = `${((rt = (rt * 1000 + .5) | 0) / 10) | 0}.${rt % 10}%`; }
            else if (rt > CONFIG.ratioExtremeDown) { tCol = '#0059fa'; tC = `${((rt = (rt * 1000 + .5) | 0) / 10) | 0}.${rt % 10}%`; }
            else { tCol = '#0059fa'; tC = (rt = cS.qU > 0 ? (cS.qD / cS.qU) : (cS.qD > 0 ? Infinity : 0)) === Infinity ? '∞x' : `${((rt = (rt * 10 + .5) | 0) / 10) | 0}.${rt % 10}x`; }
          } else { // 占比模式：上行占总和的百分比，超过阈值标红
            tCol = bR > CONFIG.ratioThreshold ? '#ff4c00' : '#0059fa';
            tC = `${(kB / 10) | 0}.${kB % 10}%`;
          }
          if (cache.kC !== tC || cache.kCol !== tCol) { cache.kC = tC; cache.kCol = tCol; tN(cache.rtPct ??= cache.rBox.querySelector('.v-rt-pct')).nodeValue = tC; cache.rtPct.style.color = tCol; }
          if (cache.kB !== kB) { cache.kB = kB; (cache.rBoxBar ??= cache.rBox.querySelector('.gege-ratio-bar-inner')).style.transform = `scaleX(${bR > 100 ? 1 : bR * 0.01})`; }
        }
        if (!(cache.dBox ??= cache.info.querySelector('.gege-down-box'))) {
          cache.dBox = document.createElement('div'); cache.dBox.className = 'gege-down-box';
          cache.dBox.innerHTML = `<div class="t-row c-down"><span>↓ <span class="v-vol"></span></span><span class="v-pct"></span></div><div class="zte-thin-bar"><div class="zte-thin-bar-inner down"></div></div>`;
          cache.info.appendChild(cache.dBox);
        }
        if (cache.vID !== cS.intDn || cache.vOD !== cC.offDn) { cache.vID = cS.intDn; cache.vOD = cC.offDn; (cache.dBoxVol ??= tN(cache.dBox.querySelector('.v-vol'))).nodeValue = fVD(cS.intDn, cC.offDn); }
        if (cache.kD !== (((cC.offDn || 0) * inv_tOD * 10 + .5) | 0)) { cache.kD = ((cC.offDn || 0) * inv_tOD * 10 + .5) | 0; (cache.dBoxPct ??= tN(cache.dBox.querySelector('.v-pct'))).nodeValue = `${(cache.kD / 10) | 0}.${cache.kD % 10}%`; (cache.dBoxBar ??= cache.dBox.querySelector('.zte-thin-bar-inner')).style.transform = `scaleX(${(cC.offDn || 0) * inv_tOD > 100 ? 1 : (cC.offDn || 0) * inv_tOD * 0.01})`; }
      }
      if ((cache.speed ??= it.querySelector('.speed'))) { // 右栏：实时网速条（左：速率，中：火花线，右：占 LAN 总速率的百分比）
        if (!(cache.enh ??= cache.speed.querySelector('.zte-enhance-speed'))) {
          cache.speed.querySelectorAll('.connect-up, .connect-down').forEach(n => { n.style.display = 'none'; });
          cache.enh = document.createElement('div'); cache.enh.className = 'zte-enhance-speed';
          cache.enh.innerHTML = `<div class="zte-bar-wrap zte-bar-up"><span class="v-val" style="white-space: nowrap; flex-shrink: 0;"></span><span class="v-spark" style="font-family: monospace; letter-spacing: -2px; font-size: 10px; margin: 0 6px; opacity: 0.65; white-space: pre; flex: 1; overflow: hidden; text-align: right;"></span><span class="v-pct" style="white-space: nowrap; flex-shrink: 0;"></span></div><div class="zte-bar-wrap zte-bar-down"><span class="v-val" style="white-space: nowrap; flex-shrink: 0;"></span><span class="v-spark" style="font-family: monospace; letter-spacing: -2px; font-size: 10px; margin: 0 6px; opacity: 0.65; white-space: pre; flex: 1; overflow: hidden; text-align: right;"></span><span class="v-pct" style="white-space: nowrap; flex-shrink: 0;"></span></div>`;
          cache.speed.appendChild(cache.enh);
        }
        cache.bU ??= cache.enh.querySelector('.zte-bar-up');
        cache.bD ??= cache.enh.querySelector('.zte-bar-down');
        let mxU = 0, mxD = 0; // 火花线纵轴上限 = 下限与 32 点历史最大值中的较大者
        for (let i = 32; i--; ) { if (cS.hU[i] > mxU) mxU = cS.hU[i]; if (cS.hD[i] > mxD) mxD = cS.hD[i]; }
        const spU = mxU < 4 ? '                ' : getSpark(cS.hU, cS.hIdx, mxU > clU0 ? mxU : clU0), spD = mxD < 4 ? '                ' : getSpark(cS.hD, cS.hIdx, mxD > clD0 ? mxD : clD0);
        if (cache.spU !== spU) { cache.spU = spU; (cache.bUSpk ??= tN(cache.bU.querySelector('.v-spark'))).nodeValue = spU; }
        if (cache.spD !== spD) { cache.spD = spD; (cache.bDSpk ??= tN(cache.bD.querySelector('.v-spark'))).nodeValue = spD; }
        if (cache.kPU !== ((cC.upRate * inv_sU * 10 + .5) | 0)) { cache.kPU = (cC.upRate * inv_sU * 10 + .5) | 0; cache.bU.style.setProperty('--p-up', cC.upRate * inv_sU > 100 ? 1 : cC.upRate * inv_sU * 0.01); (cache.bUPct ??= tN(cache.bU.querySelector('.v-pct'))).nodeValue = `${(cache.kPU / 10) | 0}.${cache.kPU % 10}%`; }
        if (cache.rU !== cC.upRate) { cache.rU = cC.upRate; (cache.bUVal ??= tN(cache.bU.querySelector('.v-val'))).nodeValue = `🔼 ${fBy(cC.upRate)}`; }
        if (cache.kPD !== ((cC.dnRate * inv_sD * 10 + .5) | 0)) { cache.kPD = (cC.dnRate * inv_sD * 10 + .5) | 0; cache.bD.style.setProperty('--p-down', cC.dnRate * inv_sD > 100 ? 1 : cC.dnRate * inv_sD * 0.01); (cache.bDPct ??= tN(cache.bD.querySelector('.v-pct'))).nodeValue = `${(cache.kPD / 10) | 0}.${cache.kPD % 10}%`; }
        if (cache.rD !== cC.dnRate) { cache.rD = cC.dnRate; (cache.bDVal ??= tN(cache.bD.querySelector('.v-val'))).nodeValue = `🔽 ${fBy(cC.dnRate)}`; }
      }
    }
  }

  // ---[UI]------------------------ 设备列表重建 / 提示区 / 面板开关 / 菜单注入 ------------------------
  // 官方列表在 Mesh 模式下会被销毁，所以我们自己渲染一份全屏面板（#gege-global-overlay），
  // 里面按 有线 / 5G / 5G / 2.4G 分组列出设备；每张卡片的 data-gege-mac 就是 rUI 重建卡片索引的依据。
  // 重建整个面板内容。成功后把 _domRebuilt 置 true，让 rUI 下一帧重新索引卡片。
  async function bVD(ol) {
    try {
      const h2 = [], h52 = [], h58 = [], hW = [];
      let join = 0;
      (S.pLC === lCxt ? S.pL : parseXml(lCxt, "OBJ_CLIENTS_ID", RX_CLI)).forEach(d => { // rSD 已解析过同一份文本就直接用
        if (!d.MACAddress) return;
        // 单台设备的卡片骨架（三列：头像+名称 / IP+MAC / 实时网速）；具体数字由 rUI 填充
        const m = nM(d.MACAddress), ifc = d.Interface || '';
        (['wl0', 'wlan0', 'wlan1', 'wl1'].includes(ifc) ? h2 // 按接口名分到 有线 / 5G / 5G / 2.4G 四组
          : ['wlan5', 'wl4', 'wlan4', 'wl3', 'wlan3'].includes(ifc) ? h52
          : (ifc === 'wl2' || ifc === 'wlan2' || ifc === 'wl5' || (/w/i.test(ifc) && !/wan/i.test(ifc))) ? h58
          : hW).push(`<div class="col-md-12 col-xs-12 config-item gege-list-item${window.gegeRenderedMacs.size && !window.gegeRenderedMacs.has(m) ? (++join, ' gege-dev-new') : ''}" data-gege-mac="${m}"><div class="config-item-box" style="display: flex; align-items: stretch;"><div class="col-md-5 col-xs-7 logo" style="width: 33%; display: flex; flex-direction: row; align-items: center;"><div class="dev-logo" style="width: 50px; height: 50px; min-width: 50px; margin-right: 15px; background: url('/jquery/static/img/home/unknown_computer.png') 0% 0% / 50px no-repeat; display: flex; flex-direction: column; align-items: center; justify-content: center;"></div><div class="dev-intro" style="flex: 1; display: flex; flex-direction: column; justify-content: flex-start; min-height: 100px;"><div style="display: flex; justify-content: space-between; align-items: baseline; width: 95%;"><div class="dev-name" style="font-weight: bold; color: #333; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0; margin-right: 8px;">${escapeHTML(d.AliasName || d.HostName || d.DisplayedPictureName || '未知设备')}</div><div class="gege-rssi" style="font-size: 12px; font-weight: bold; color: #666; font-family: Consolas; white-space: nowrap; flex-shrink: 0;"></div></div><div class="gege-online-time" style="color: #999; font-size: 12px; font-family: Consolas; margin-top: 4px;">${fOT(+(d.OnlineDuration || d.OnlineTime || d.LeaseTime || 0))}</div></div></div><div class="col-md-4 col-xs-5 info" style="width: 27%; display: flex; flex-direction: column; padding: 0 10px; border-right: 1px solid #eee;"><div class="dev-ip" style="color: #666; font-family: Consolas;">${escapeHTML(d.IPAddress || '')}</div><div class="dev-number grey" style="color: #999; font-size: 12px; font-family: Consolas;">MAC：${m}</div></div><div class="col-md-3 col-xs-12 speed" style="width: 40%; display: flex; flex-direction: column; justify-content: center; padding: 0 10px;"></div></div></div>`);
      });
      join = !window.gegeRenderedMacs.size ? 0 : join ? 1 : (h2.length + h52.length + h58.length + hW.length < window.gegeRenderedMacs.size ? -1 : 0);
      // Mesh 适配徽标：隐藏设备里存在“不是 Mesh 子节点”的（mesh 字段显式为 false）就显示“全面适配”；旧徽标要在 innerHTML 被替换之前读，显示过“全面适配”就不再降级
      requestAnimationFrame(() => {
        ol.innerHTML = `<div style="padding: 20px; max-width: 1580px; margin: 0 auto; min-height: 100%;"><div id="gege-board-anchor"></div><div id="config-list" class="config-list gege-list-container"><div class="gege-section"><div class="config-title">有线设备${(window.gegeHiddenDevices && Object.keys(window.gegeHiddenDevices).length > 0) ? `<span id="gege-mesh-badge" style="color: #ff4c00; font-size: 13px; font-weight: normal; margin-left: 10px; font-family: Consolas;">(哥哥科技：${ol.querySelector('#gege-mesh-badge')?.textContent === '(哥哥科技：Mesh全面适配)' || Object.values(window.gegeHiddenDevices).some(d => d?.mesh === false) ? 'Mesh全面适配' : '智能Mesh适配'})</span>` : ''}</div>${hW.join('')||'<div class="gege-empty-state">没有连接设备</div>'}</div><div class="gege-section"><div class="config-title">无线设备（${S.is5G_149?'5.8GHz':'5.2GHz'}）</div>${h52.join('')||'<div class="gege-empty-state">没有连接设备</div>'}</div><div class="gege-section"><div class="config-title">无线设备（${S.is5G_149?'5.2GHz':'5.8GHz'}）</div>${h58.join('')||'<div class="gege-empty-state">没有连接设备</div>'}</div><div class="gege-section"><div class="config-title">无线设备（2.4GHz）</div>${h2.join('')||'<div class="gege-empty-state">没有连接设备</div>'}
        </div><div style="margin-top: 25px; padding-top: 15px; border-top: 1px dashed #eee; text-align: center; font-family: Consolas, 'Microsoft YaHei', sans-serif;"><div style="font-size: 11.5px; color: #777; font-style: italic; margin-bottom: 8px;">“在一个文明社会，干净的、不被监视与吸血的网络，是我们每个人的基本权利。”　<a href="https://github.com/ucxn/Bro-Stat/blob/main/.github/Install.md#安卓客户端" target="_blank" style="color: #e53935; font-style: normal; text-decoration: underline;">点击下载/了解 APP</a></div><div style="font-size: 10.5px; color: #999; line-height: 1.3; margin-bottom: 8px;">本交互式界面为“哥哥科技”范文；分享请使用官方链接，仅对尊重署名且持续保留者开放源代码，按“原样”免费提供，不对其适用性、稳定性、精密度或任何商业场景的合规性作任何担保。<a href="https://github.com/ucxn/ZTE-Stat_Max/blob/main/LICENSE.markdown" target="_blank" style="color: #777; text-decoration: underline;">分享/查看许可证</a><br>协议规定：基于本文的任何修改均不得移除本界面的署名，也不得弱化“显示的程度”。保持显著GUI署名、原样保留全文中所有“哥哥科技”样式完全不变且轻松可见，是使用任意文本码的合法性的前置条件。
        </div><div style="font-size:12px;color:#555;"><svg xmlns="http://www.w3.org/2000/svg" width="110" height="18" viewBox="0 0 122 20" role="img" aria-label="Brother 哥哥设计" style="vertical-align:middle;margin-right:6px"><defs><linearGradient id="bg1" x2="0" y2="1"><stop stop-color="#4b4b4b"/><stop offset=".5" stop-color="#333"/><stop offset="1" stop-color="#1f1f1f"/></linearGradient><linearGradient id="bg2" x2="0" y2="1"><stop stop-color="#52d58c"/><stop offset=".52" stop-color="#31bc71"/><stop offset="1" stop-color="#218b50"/></linearGradient><linearGradient id="sh" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset=".46" stop-opacity="0"/><stop offset="1" stop-opacity=".1"/></linearGradient><clipPath id="c"><rect width="122" height="20" rx="4"/></clipPath></defs><g clip-path="url(#c)"><path fill="url(#bg1)" d="M0 0h24v20H0z"/><path fill="url(#bg2)" d="M24 0h98v20H24z"/><path fill="url(#sh)" d="M0 0h122v20H0z"/></g><g transform="translate(4 2)"><rect width="15" height="15" rx=".6" fill="#fff"/><rect x="1" y="1" width="13" height="13" fill="#58d18d"/><path fill="#fff" d="M1 1h7v7z"/><path fill="#32bf70" d="M8 1h6v13H8z"/><path fill="#1ba856" d="M1 14h7V8l6 6z"/></g><g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="73" y="15" fill="#000" fill-opacity=".28">Broware BY NC</text><text x="73" y="14">Broware BY NC</text></g></svg>
		<a href="https://github.com/ucxn/ZTE-Stat_Max" target="_blank" style="color:#0059fa;text-decoration:none;font-weight:bold;">ZTE-Stat_Max 增强组件</a> <span title="定稿时间：2026-12.16 19时&#10;体裁设计：哥哥科技 BroTech&#10;Bilibili UID：501430041&#10;QQ群：680464365" style="cursor:help; border-bottom:1px dotted #ccc; font-family:Consolas;">${版本号}</span> | Copyright &copy; 2026 <a href="https://www.bilibili.com/video/BV1PtR7B8ECC" target="_blank" style="color: #0059fa; text-decoration: none; font-weight: bold;">哥哥科技</a> (BroTech)<span style="color: #888; font-weight: normal;">&nbsp;&nbsp;朋友：<a href="https://space.bilibili.com/544253177" target="_blank" style="color: #0059fa; text-decoration: none; font-weight: bold;">明明不远</a><span style="color: #888; font-weight: normal;"> | 保留所有权利</span>&nbsp;&nbsp;<a href="https://scriptcat.org/zh-CN/script-show-page/6194" target="_blank" style="color: #666; text-decoration: none;">点此分享</a>&nbsp;&nbsp;闲鱼友链：<a href="https://www.goofish.com/personal?userId=2216485229713" target="_blank" style="color: #0059fa; text-decoration: none; font-weight: bold;">音像闲置好物</a></div></div></div></div>`;
        if (S.bd) { // 仅在列表真实变动时触发纯 CSS GPU 合成层微光（双关键帧交替，零 reflow、零定时器；首次打开或强制重绘无变动时顺手清掉旧类，不误闪；平时帧不进 bVD 零开销）
          S.bd.classList.remove('gb-in', 'gb-out', 'gb-f0', 'gb-f1');
          if (join) S.bd.classList.add(join > 0 ? 'gb-in' : 'gb-out', (S.bd._f = !S.bd._f) ? 'gb-f0' : 'gb-f1');
        }
      window.gegeRenderNotice && window.gegeRenderNotice();
      S._domRebuilt = true;});}
    catch (e) {
      requestAnimationFrame(() => {
        ol.innerHTML = `<div style="padding: 20px; color: red;">数据渲染失败: ${escapeHTML(e.message)}</div>`;
      });
    }
  }
  // ---- 悬浮按钮（injectMode 1 / 2 / 3）----
  window.createGegeFloatingBtn = function () {
    if (document.getElementById('gege-floating-btn')) return;
    const b = document.createElement('div');
    b.id = 'gege-floating-btn';
    b.innerHTML = '🛸';
    b.style.cssText = `position: fixed; ${CONFIG.injectMode === 3 ? 'bottom: 60px; right: 60px;' : 'top: 20px; right: 16%;'} width: 50px; height: 50px; background: linear-gradient(135deg, #0059fa, #00c6ff); color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 48px; box-shadow: 0 4px 15px rgba(0,89,250,0.5); cursor: pointer; z-index: 99999; transition: transform 0.3s ease; user-select: none;`;
    b.
    onmouseover = () => {
      b.style.transform = 'scale(1.1) rotate(15deg)';
    };
    b.onmouseout = () => {
      b.style.transform =
        'scale(1) rotate(0deg)';
    };
    b.onclick = () => window.gegeTogglePanel();
    document.body.appendChild(b);
  };
  // ---- 面板开关 ---- fS：true 强制打开，false 强制关闭，缺省则在开 / 关之间切换
  window.gegeTogglePanel = function (fS = null) {
    let o = document.getElementById('gege-global-overlay');
    const aT = document.querySelector('#gege-menu-wrapper a'),
      lT = document.querySelector('#gege-menu-wrapper li'),
      首次启动 = !window.gegeBActivated;
    if (!(fS !== null ? fS : !(o && o.style.display === 'block'))) {
      if (lT) {
        lT.classList.remove(
          'is-active');
        lT.style.color = 'rgb(255, 255, 255)';
      }
      if (o) {
        o.style.display = 'none';
        S.bd?.classList.remove('gb-in', 'gb-out', 'gb-f0', 'gb-f1');
        for (const el of o.querySelectorAll('.gege-dev-new')) el.classList.remove('gege-dev-new');
      }
      return;
    }
    if (aT &&
      lT) {
      aT.classList.add('router-link-exact-active', 'router-link-active');
      lT.classList.add('is-active');
      lT.style.color =
        'rgb(61, 163, 247)';
    }
    if (!o) {
      o = document.createElement('div');
      o.id = 'gege-global-overlay';
      document.body.appendChild(o);
      S.ol = o;
    }
    o.style.display = 'block';
    S.lTick = 0;
    if (首次启动) {
      window.gegeBActivated = !0;
      XMLHttpRequest.prototype.open = oOp;
      // 面板第一次激活：关掉空闲期的定时器（改由 B 引擎接管），启动物理网口、外网计数器、信道探测与熔断监视
      // 点火：A 引擎在点开面板前只记了逻辑 WAN，这里归零，让它和物理口、外网计数器、LAN 积分同一个起点。整个页面周期只来一次。
      // 速率状态（wInstUp、wLT）不动，否则下一次积分的底边会乱；存档模式 2 已读档时不动，读档本来就要跨会话延续
      if (!S.snapLoaded) S.wTotUp = S.wTotDn = S.w2TotUp = S.w2TotDn = S.wZEU = S.wZED = S.wZEUC = S.wZEDC = S.lwTU = S.lwTD = 0;
      clearTimeout(window.gegeMasterTimer);
      window.gegeMasterTimer = null;
      if (CONFIG.lanPortMode > 0 && !window.gegePortTimer) {
        if (CONFIG.lanPortMode === 2) { gWUp = () => Phys.wU || 0; gWDn = () => Phys.wD || 0; } // WAN 高速接管主线：WAN 速率改为直接读物理口
        if (CONFIG.物理WAN速率序列自动导出) { // 线性缓冲：写满即导出、游标归零，无取模无掩码，容量不必是 2 的幂
          const U = new Uint32Array(86400), D = new Uint32Array(86400); // s2b 输出已是整数，直接存
          let n = 0, t0 = Date.now(), url = '', a;
          recPhys = (u, d) => {
            U[n] = u; D[n] = d;
            if (++n < 86400) return;
            n = 0; const t = Date.now();
            a ||= document.createElement('a'); url && URL.revokeObjectURL(url); // 独立的 a / url，不与逻辑 WAN 导出共用
            a.href = url = URL.createObjectURL(new Blob([`\uFEFF起始时间戳毫秒,${t0}\n结束时间戳毫秒,${t}\n名义采样间隔秒,${CONFIG.portInterval}\n上行bit/s,${U.join()}\n下行bit/s,${D.join()}`], {type: 'text/csv;charset=utf-8;'}));
            a.download = `哥哥科技_物理WAN速率序列_${t}.csv`; a.click(); t0 = t; // 口断开/请求失败的秒不产生点：有效间隔 = (结束-起始)/N
          };
        }
        window.gegePortTimer = setInterval(fPP, CONFIG.portInterval * 1000);
        fPP();
      }
      if (CONFIG.外网计数器 !== 0) window.gegeWCTimer = setInterval(fWC, CONFIG.外网计数器刷新 * 1000);
      // 读取无线信道：算出 2.4G / 5G 的 RSSI 频率修正量 = 20·log10(5G 中心频率 / 2.4G 中心频率)，信道缺失时用 44 / 9 兜底；并判断 5G 是否用了 149~177 信道
      fetch(`/?_type=vueData&_tag=wlanConfig_data&_=${Date.now()}`)
      .then(r => r.text())
      .then(t => {
        const 信道 = [...t.matchAll(/<ParaName>ChannelInUsed<\/ParaName><ParaValue>(\d+)<\/ParaValue>/g)].map(v => +v[1]);
        S.RSSI频率修正 = 20 * Math.log10((5000 + 5 * (信道.find(v => v > 31 && v < 178) || 44)) / (2407 + 5 * (信道.find(v => v > 0 && v < 14) || 9)));
        uRSSI();
        if (!S.is5G_149 && 信道.some(v => v > 148 && v < 178)) {
          S.is5G_149 = !0;
          document.getElementById('gege-global-overlay')?.style.display === 'block' && bVD(document.getElementById('gege-global-overlay'));
        }
      }).catch(e => { S.RSSI频率修正 = 20 * Math.log10(5220 / 2452); uRSSI(); console.warn("[哥哥科技] 无线信道彩蛋探测异常:", e); }); // 起到科普中国有5.2G和5.8G的作用，避免笼统的5GHz，哪怕用户的单个路由器不一定有三频功能。
      // 熔断：档位 1 下 8.5 秒内仍然没有设备数据，说明固件阉割了常规接口 → 自动切到档位 2（强制大包）；不伺候“刚点开不到 0.1 秒就秒关还干等 8.5 秒”的极小众操作
      if (CONFIG.forceMeshMode === 1) {
        setTimeout(() => {
          if (window.gegeRenderedMacs.size === 0) {
            console.log("⏱️ [哥哥科技] 超时熔断生效：强制切入档位2");
            CONFIG.forceMeshMode = 2;
            clearInterval(window.gegeMasterTimer);
            if (window.gegeLanTimer) clearInterval(window.gegeLanTimer);
            eBET(!1);  // 立即打一枪 LAN 大包
            // 大包请求的时钟：LAN 刷新间隔越短，请求间隔放大得越多，避免大包请求压垮路由器
            window.gegeMasterTimer = setInterval(rSD, CONFIG.wanRefreshInterval * 1000);
            window.gegeLanTimer = setInterval(() => eBET(!1), CONFIG.lanRefreshInterval * (1 + .5 * ((CONFIG.lanRefreshInterval <= 10) + (CONFIG.lanRefreshInterval <= 7.5) + (CONFIG.lanRefreshInterval <= 6) + (CONFIG.lanRefreshInterval <= 5)) + 2 * (CONFIG.lanRefreshInterval <= 3)) * 1000); //大包时钟
            // 熔断横幅 → 15 秒后无条件撤下；仍无设备则换成求助面板，有设备则直接显示列表，到此为止（只跑一次）
            window.gegeNotice = 'fallback';
            window.gegeRenderNotice();
            setTimeout(() => {
              window.gegeNotice = window.gegeRenderedMacs.size === 0 ? 'help' : null;
              window.gegeRenderNotice();
            }, 15000);
          }
        }, 8500);
      }
    }
    bVD(o).then(() => {
      eBET().finally(() => {
        if (首次启动 && !window.gegeMasterTimer) { // 面板首次打开后的主定时器：按配置选择“合并节拍”或“WAN / LAN 分开节拍”
          if (CONFIG.forceMeshMode === 2) {
            window.gegeMasterTimer = setInterval(rSD, CONFIG.wanRefreshInterval * 1000);
            window.gegeLanTimer = setInterval(() => eBET(!1), CONFIG.lanRefreshInterval * (1 + .5 * (CONFIG.lanRefreshInterval <= 10) + .5 * (CONFIG.lanRefreshInterval <= 7.5) + .5 * (CONFIG.lanRefreshInterval <= 6) + .5 * (CONFIG.lanRefreshInterval <= 5) + 2 * (CONFIG.lanRefreshInterval <= 3)) * 1000); //中|大包时间字面量计算
          } else if (CONFIG.wanRefreshInterval === CONFIG.lanRefreshInterval) {
            window.gegeMasterTimer = setInterval(eBET, CONFIG.wanRefreshInterval * 1000);
          } else {
            window.gegeMasterTimer = setInterval(rSD, CONFIG.wanRefreshInterval * 1000);
            window.gegeLanTimer = setInterval(() => eBET(!1), CONFIG.lanRefreshInterval * 1000);
          }
        }
      });
    });
  };

  function iGM() {
    const mC = document.querySelector('.menu_items'), gW = mC?.querySelector('div')?.cloneNode(!0);
    if (!gW) return;
    gW.id = 'gege-menu-wrapper';
    const aT = gW.querySelector('a'), lT = gW.querySelector('li');
    if (aT) {
      aT.href = "javascript:void(0);";
      aT.classList.remove(
        'router-link-exact-active', 'router-link-active');
    }
    if (lT) {
      lT.classList.remove('is-active');
      const tS = lT.querySelector('span');
      if (tS) {
        const pT = (t, s) => {
          const l = s.length, o = (l === 6) ? (l + 9) : 15;
          return decodeURIComponent(
            escape(window.atob(t.substring(o).split('').reverse().join(''))));
        };
        const aM = {
          'ZTE_WIRED_PoE': "ZTE_AUTH_TOKEN_/xK9vP2mQ5zL8wJ4nB7cT1fR",
          'ZTE_NEBULA_MAX': "ZTE_AUTH_TOKEN_/2p5i2Z6Aqo5Re65lOZ5lOZ5",
          'ZTE_LEGACY_OS': "ZTE_AUTH_TOKEN_/pM4aC7yX9kH3bV2rN6dW8qG"
        };
        const gHP = () => {
          const m = Object.keys(aM).length,
            hI = (m << 2) - 10;
          return Object.keys(aM)[hI ^ 3];};
        tS.textContent = pT(aM[gHP()], tS.textContent);
      }
      lT.querySelectorAll(
        'img').forEach(i => i.remove());
      const eS = document.createElement('span');
      eS.textContent = '🚀';
      eS.style.cssText = `font-size: ` +
        `20px; margin-right: 5px; vertical-align: middle; display: inline-block; width: 22px; text-align: center;`;
      if (
        tS) lT.insertBefore(eS, tS);
      lT.style.color = 'rgb(255, 255, 255)';
    }
    mC.appendChild(gW);
    document.
    addEventListener('click', function (e) {
      const cW = e.target.closest('.menu_items > div');
      if (!cW) return;
      if (
        cW.id === 'gege-menu-wrapper') {
        e.preventDefault();
        e.stopPropagation();
        document.getElementById('gege-floating-btn')?.remove();
        window.gegeTogglePanel(!0);
      }
      else {
        window.
        gegeTogglePanel(!1);
      }
    }, !0);
  }

  // ---[9]------------------------ 后台探针：物理网口 / 外网计数器 / Mesh 大包引擎 / 调度 ------------------------
  // ---- 物理网口探针 ----
  // 注意方向：路由器“发送”= 设备下载，“接收”= 设备上传；WAN 口则正好相反（发送 = 上传）
  window.gegePortTimer = null;
  let fPPRunning = !1;
  function uPP(id, dn, u, n) { // 单口入账/拔线归零（拔线传 dn=0,u=0 复用同一套梯形公式，零重复逻辑，会被 V8 完整内联）
    if (!id) return;
    if (id === Phys._wID) {
      if (!Phys.lT) Phys.lT = n;
      else if (Phys.wU !== u || Phys.wD !== dn) {
        if (Phys.wU > 0) { Phys.tU += (Phys.wU + u) * (n - Phys.lT) * 0.0005; } else if (u > 0) { Phys.tU += u * 0.5 * CONFIG.portInterval; Phys.zEU = (Phys.zEU || 0) + u * 0.5 * CONFIG.portInterval; Phys.zEUC = (Phys.zEUC || 0) + 1; }
        if (Phys.wD > 0) { Phys.tD += (Phys.wD + dn) * (n - Phys.lT) * 0.0005; } else if (dn > 0) { Phys.tD += dn * 0.5 * CONFIG.portInterval; Phys.zED = (Phys.zED || 0) + dn * 0.5 * CONFIG.portInterval; Phys.zEDC = (Phys.zEDC || 0) + 1; }
        Phys.lT = n;
      }
      Phys.wU = u; Phys.wD = dn;
      if (recPhys) recPhys(u, dn);
    } else {
      const s = Phys.p[Phys._pM[id] || id] ??= (Phys._ks.push(Phys._pM[id] || id), { u: u, dn: dn, tU: 0, tD: 0, lT: n });
      if (s.u !== u || s.dn !== dn) {
        s.tU += s.u > 0 ? (s.u + u) * (n - s.lT) * 0.0005 : (u > 0 ? u * 0.5 * CONFIG.portInterval : 0);
        s.tD += s.dn > 0 ? (s.dn + dn) * (n - s.lT) * 0.0005 : (dn > 0 ? dn * 0.5 * CONFIG.portInterval : 0);
        s.lT = n;
      }
      s.u = u; s.dn = dn;
    }
  }
async function fPP() {// 物理网口探针：读取每个网口的收发速率，对 WAN 口和各 LAN 口分别做积分
    if (fPPRunning) return;
    fPPRunning = !0;
    try {
      const r = await fetch(`/?_type=vueData&_tag=vue_internet_ethport_data&_=${Date.now()}`);
      if (!r.ok) return;
      const n = performance.now(), txt = await r.text(); // 响应头到达即取时间，和外网计数器同口径
      if (!Phys._pM) { // 终生只解析一次字典并探测布局，零 GC；首包为空就下一秒再来
        const pI = parseXml(txt, "OBJ_ETHPORT_INFO_ID");
        if (pI.length) {
          Phys._pM = {};
          pI.forEach(d => {
            if (d._InstID) { Phys._pM[d._InstID] = d.EthPortAliasName || d._InstID; if (d.WanType === '1' || d.EthPortAliasName === 'ETH_WAN') Phys._wID = d._InstID; }
          });
          if ((Phys._off = txt.indexOf('<OBJ_ETHPORT_STATE_ID>')) >= 0 && !/^<OBJ_ETHPORT_STATE_ID>(?:<Instance><ParaName>_InstID<\/ParaName><ParaValue>[^<]+<\/ParaValue><ParaName>EthPortRecvRate<\/ParaName><ParaValue>[^<]*<\/ParaValue><ParaName>EthPortSendRate<\/ParaName><ParaValue>[^<]*<\/ParaValue><ParaName>EthPortStatus<\/ParaName><ParaValue>[^<]*<\/ParaValue><\/Instance>)+<\/OBJ_ETHPORT_STATE_ID>/.test(txt.slice(Phys._off))) Phys._off = -1;
        } else return; // 没有网口字典就认不出 WAN，这一秒整个跳过
      }
      // 偏移缓存(_off>=0) + 跳壳零对象直扫 + 位掩码(_live)追踪在线口：标准固件首字节命中并越过每口前 220 字节固定壳，空网口仅 1 次字节判定 + 1 次按位与；非标准固件(_off<0)自动退回 parseXml
      let p = Phys._off >= 0 ? (txt.startsWith('<OBJ_ETHPORT_STATE_ID>', Phys._off) ? Phys._off : txt.indexOf('<OBJ_ETHPORT_STATE_ID>')) : -1;
      if (p >= 0) {
        Phys._off = p; p += 22;
        for (let q, bit = 1; txt.charCodeAt(p) === 60 && txt.charCodeAt(p + 1) === 73 && (q = txt.indexOf('</Instance>', p + 220)) >= 0; p = q + 11, bit <<= 1) {
          if (txt.charCodeAt(q - 13) === 48 && txt.charCodeAt(q - 14) === 62) {
            Phys._live |= bit;
            uPP(txt.slice(p + 49, p = txt.indexOf('<', p + 49)), s2b(txt.slice(p + 59, p = txt.indexOf('<', p + 59))), s2b(txt.slice(p + 59, txt.indexOf('<', p + 59))), n);
          } else if (Phys._live & bit) {
            Phys._live &= ~bit;
            uPP(txt.slice(p + 49, txt.indexOf('<', p + 49)), 0, 0, n);
          }
        }
      } else if (Phys._off < 0) parseXml(txt, "OBJ_ETHPORT_STATE_ID").forEach((d, i) => {
        if (d.EthPortStatus === '0') { Phys._live |= 1 << i; uPP(d._InstID, s2b(d.EthPortRecvRate), s2b(d.EthPortSendRate), n); }
        else if (Phys._live & (1 << i)) { Phys._live &= ~(1 << i); uPP(d._InstID, 0, 0, n); }
      });
      if ((S.ol || (S.ol = document.getElementById('gege-global-overlay')))?.style.display !== 'block') return; // 面板没打开 / 看板还没建好就不用写界面
      const g = S.bd?._g;
      if (!g) return;
      const db = g['gb-phys-data'];
      if (db._k !== Phys._ks.length) { // 每秒一次的地方：网口集合变了才重排结构，平时只改文字
        db._k = Phys._ks.length; g['gb-phys-row'].style.display = Phys._ks.length ? 'flex' : 'none'; // 一个 LAN 口都没插就整行不占位，插上后下一秒自己出现
        db.innerHTML = Phys._ks.map(k => `<span style="margin-right:16px; white-space:nowrap; font-weight:normal; color:#333;">${k}:<span class="c-up" style="display:inline-block; min-width:55px; font-weight:bold; margin-left:6px; text-align:left;"></span><span class="c-down" style="display:inline-block; min-width:55px; font-weight:bold; margin-left:10px; text-align:left;"></span><span style="margin-left:6px; color:#666;">(<span style="color:#9c27b0;"></span>，<span style="color:#4caf50;"></span>)</span></span>`).join('');
        // 每个网口 4 个文字节点：[速率1, 速率2, 积分1, 积分2]；_v 存上次数值做前置脏检查
        db._n = Array.from(db.children, e => [e.children[0], e.children[1], e.children[2].children[0], e.children[2].children[1]]);
        db._v = Phys._ks.map(() => new Float64Array(4).fill(-1));
      }
      for (let i = 0; i < Phys._ks.length; i++) {
        const v = Phys.p[Phys._ks[i]], c = db._v[i];
        if (c[0] !== v.dn) { c[0] = v.dn; tN(db._n[i][0]).nodeValue = fBy(v.dn); }
        if (c[1] !== v.u) { c[1] = v.u; tN(db._n[i][1]).nodeValue = fBy(v.u); }
        if (c[2] !== v.tD) { c[2] = v.tD; tN(db._n[i][2]).nodeValue = fSV(v.tD); }
        if (c[3] !== v.tU) { c[3] = v.tU; tN(db._n[i][3]).nodeValue = fSV(v.tU); }
      }

      if (CONFIG.lanPortMode === 1 && !S.hasW2 && Phys.lT) {
        const bn = S.bd._n, mC = bn[25] !== 2;
        if (g['gb-pwan-bps-container']) {
          if (mC) g['gb-pwan-bps-container'].style.display = 'inline';
          if (mC || bn[26] !== Phys.wU) { bn[26] = Phys.wU; tN(g['gb-pwan-bps-up']).nodeValue = '🔼 ' + fB(Phys.wU); }
          if (mC || bn[27] !== Phys.wD) { bn[27] = Phys.wD; tN(g['gb-pwan-bps-down']).nodeValue = '🔽 ' + fB(Phys.wD); }
        }
        if (g['gb-pwan-vol-container']) {
          if (mC) g['gb-pwan-vol-container'].style.display = 'flex';
          if (mC || bn[28] !== Phys.tU) { bn[28] = Phys.tU; tN(g['gb-pwan-tot-up']).nodeValue = '🔼 ' + fV(Phys.tU); }
          if (mC || bn[29] !== Phys.tD) { bn[29] = Phys.tD; tN(g['gb-pwan-tot-down']).nodeValue = '🔽 ' + fV(Phys.tD); }
          if (g['gb-pwan-zero-up']) {
            if (mC || bn[30] !== Phys.zEU) { bn[30] = Phys.zEU; tN(g['gb-pwan-zero-up']).nodeValue = Phys.zEU ? fSV(Phys.zEU) : ''; }
            if (mC || bn[31] !== Phys.zED) { bn[31] = Phys.zED; tN(g['gb-pwan-zero-down']).nodeValue = Phys.zED ? fSV(Phys.zED) : ''; }
            if (mC || bn[32] !== Phys.zEUC) { bn[32] = Phys.zEUC; tN(g['gb-pwan-zero-up-cnt']).nodeValue = Phys.zEUC || 0; }
            if (mC || bn[33] !== Phys.zEDC) { bn[33] = Phys.zEDC; tN(g['gb-pwan-zero-down-cnt']).nodeValue = Phys.zEDC || 0; }
          }
        }
        bn[25] = 2;
      }
    } catch (e) {console.warn(e);}
    finally { fPPRunning = !1; }
  }

  // ---- 外网字节计数器：读路由器 WAN 口的 Tx / Rx 字节数，用来校验积分精度 ----
  // 计数器是 32 位的，两次采样间不能跑满一圈（4 GiB）。两次响应若乱序，>>> 0 会把负差算成一整圈，所以必须防重入。
  let fWCRunning = !1; // 两次响应一旦乱序，>>> 0 会把负差算成一整圈 4 GiB
  async function fWC() {
    if (fWCRunning) return;
    fWCRunning = !0;
    try {
      const r = await fetch(CONFIG.外网计数器 & 2 ? `/?_type=vueData&_tag=home_internetreg_lua_no_update_sess&IF_OP=refresh&_=${Date.now()}` : `/?_type=vueData&_tag=vue_mainwan_data&_=${Date.now()}`);
      const n = performance.now(), t = r.ok ? await r.text() : '';
      // 实测核对：vue_mainwan_data 里 Rx 紧跟 Tx；home_internetreg 里 Tx 在前、Rx 在后且中间隔着几十个字段，所以两个字段必须各取各的
      const iR = t.indexOf('<ParaName>RxBytes</ParaName>'), iT = t.indexOf('<ParaName>TxBytes</ParaName>');
      if (iR < 0 || iT < 0) {
        if (CONFIG.外网计数器 === undefined) CONFIG.外网计数器 = -2; // -2: 接口 1 不通，正在试接口 2
        else if (CONFIG.外网计数器 < 0) { CONFIG.外网计数器 = 0; clearInterval(window.gegeWCTimer); }
        return;
      }
      // 官方 XML 里取一个字段的整数值：定位到 <ParaName> 之后的第一个 <ParaValue>
      const tx = parseInt(t.slice(t.indexOf('<ParaValue>', iT) + 11)), rx = parseInt(t.slice(t.indexOf('<ParaValue>', iR) + 11));
      if (tx !== tx || rx !== rx) return;
      if (!(CONFIG.外网计数器 > 0)) CONFIG.外网计数器 = CONFIG.外网计数器 & 2 || 1;
      if (WC.rx === undefined) WC.p = CONFIG.readSaveData !== 2 && Phys.lT > 0; // 物理积分不存档，读档模式只和逻辑 WAN 比
      // 积分只在速率变化时结账，此刻还有一段按当前速率没入账，补到计数器的采样时刻再比
      let iU = WC.p ? Phys.tU + Phys.wU * (n - Phys.lT) * 0.001 : S.wTotUp + S.wInstUp * (n - S.wLT) * 0.001,
        iD = WC.p ? Phys.tD + Phys.wD * (n - Phys.lT) * 0.001 : S.wTotDn + S.wInstDn * (n - S.wLT) * 0.001;
      // 首帧借积分当起点，两行数字从此对齐；读档模式接着存档里的计数器走，积分不再覆盖它
      if (WC.rx === undefined) { WC.u ??= iU; WC.d ??= iD; }
      else { WC.u += ((tx - WC.tx) >>> 0) * 8; WC.d += ((rx - WC.rx) >>> 0) * 8; }
      WC.tx = tx; WC.rx = rx;
      const g = S.bd?._g;
      if (!g) return;
      if (g['gb-wc-row']._p !== WC.p) { g['gb-wc-row']._p = WC.p; g['gb-wc-row'].style.display = 'flex'; g['gb-wc-src'].textContent = WC.p ? '(物理)' : '(逻辑)'; }
      g['gb-wc-up'].textContent = `🔼 ${fV(WC.u)}`;
      g['gb-wc-down'].textContent = `🔽 ${fV(WC.d)}`;
  // 积分精度的百分比文本，保留两位小数（分子为积分值，分母为计数器值）
      g['gb-wc-pu'].textContent = WC.u ? (iU = (iU * 1e4 / WC.u + .5) | 0, `${(iU / 100) | 0}${P2[iU % 100]}%`) : '--';
      g['gb-wc-pd'].textContent = WC.d ? (iD = (iD * 1e4 / WC.d + .5) | 0, `${(iD / 100) | 0}${P2[iD % 100]}%`) : '--';
    } catch (e) {console.warn(e);}
    finally { fWCRunning = !1; }
  }
  window.gegeBActivated = !1;
  window.gegeEngineRunning = !1;
  window.gegeLastDevCount = -1;
  window.gegeLastMeshDevCount = -1;
  window.gegeHiddenDevices = {};
  window.gegeTimerStarted = !1;
  window.gegeSyncAnchor = 0;
  window.gegeTickCount = 0;
  window.gegeMasterTimer = null;
  let bigReq = null; // 合并并发请求：同一时刻只发一个
  // ---- Mesh “大包”接口：一次性拿到所有设备（含官方列表里看不到的 Mesh 子节点设备）----
  // 同时顺便刷新 RSSI 与上联节点；并和官方列表对比，找出“官方看不到”的设备记入 gegeHiddenDevices。
  async function getBigLan() {
    if (!bigReq) bigReq = (async () => {
      const liR = await fetch(`/?_type=vueData&_tag=localnet_lan_info_lua&_=${Date.now()}`);
      if (!liR.ok) throw new Error(`HTTP ${liR.status}`);
      const liT = await liR.text();
      if (!liT.includes('<OBJ_LAN_INFO_ID>')) throw new Error("OBJ_LAN_INFO_ID 缺失");
      const dL = parseXml(liT, "OBJ_LAN_INFO_ID", RX_BIG_LAN);
      uRSSI(dL);
      if (typeof window.gegeLastLanFingerprint === 'string') {
        const mS = new Set(window.gegeLastLanFingerprint ? window.gegeLastLanFingerprint.split('|') : []),
          nHD = Object.create(null);
        dL.forEach(d => {
          if (d.Active === '1' && d.MACAddress && d.MACAddress !== "00:00:00:00:00:00") {
            const m = nM(d.MACAddress);
            if (!mS.has(m)) { // 官方列表里已有的 MAC 之外的在线设备，就是“隐藏设备”
              nHD[m] = { name: d.DevName || d.HostName || d.DisplayedPictureName || d.AliasName || "Mesh设备", iface: d.IFAliasName === 'SSID1' ? 'wl0' : d.IFAliasName === 'SSID5' ? 'wl4' : (d.Interface || ""), origMac: d.MACAddress, mesh: d.DevMeshType === '3' };
            }
          }
        });
        const nk = Object.keys(nHD);
        if (nk.sort().join('|') !== Object.keys(window.gegeHiddenDevices).sort().join('|') ||
            Object.values(nHD).some(d => d?.mesh === false) !== Object.values(window.gegeHiddenDevices).some(d => d?.mesh === false)) {
          window.gegeForceUIRedraw = !0;
          if (nk.length > 0) console.log("🎯 [哥哥科技] 破甲弹命中！强制狙击名单:", nk);
        }
        window.gegeHiddenDevices = nHD;
        if (!nk.length) document.getElementById('gege-mesh-badge')?.remove();
      }
      return dL;
    })().catch(e => {
      console.warn("[哥哥科技] 大包拉取失败:", e.message);
      return null;
    }).finally(() => { bigReq = null; });
    return bigReq;
  }
  // 顶部提示区（熔断横幅 / 求助面板）：状态驱动。
  // 面板每次重建都会 ol.innerHTML=…，把直接插进去的节点全部抹掉（没有设备时每个 tick 都会重建），
  // 所以这里只记录状态 gegeNotice，并在每次重建之后调用 gegeRenderNotice 重新插入。
  window.gegeNotice = null; // null | 'fallback'(熔断横幅) | 'help'(求助面板)
  window.gegeRenderNotice = function () {
    const ol = document.getElementById('gege-global-overlay');
    if (!ol) return;
    if (window.gegeNotice && ol.querySelector('.gege-list-item')) window.gegeNotice = null; // 已有设备数据：一律撤下
    ['gege-fallback-alert', 'gege-nodata-help'].forEach(id => document.getElementById(id)?.remove());
    const ac = document.getElementById('gege-board-anchor');
    if (!ac || !window.gegeNotice) return;
    const b = document.createElement('div');
    if (window.gegeNotice === 'fallback') {
      b.id = 'gege-fallback-alert';
      b.style.cssText = 'background:#fff3cd;color:#856404;padding:12px 15px;margin:15px 30px 5px 30px;border-radius:6px;border:1px solid #ffeeba;border-left:5px solid #ffc107;font-weight:bold;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,0.05);';
      b.innerHTML = '⚠️ 17秒熔断机制触发：检测到当前固件常规接口异常（被阉割），已自动为您开启【深度大包抓取模式】：请耐心等待。';
    } else {
      b.id = 'gege-nodata-help';
      b.style.cssText = 'background:#fff;color:#333;padding:14px 18px;margin:15px 30px 15px 30px;border-radius:6px;border:1px solid #e5e5e5;border-left:5px solid #0059fa;font-size:13px;line-height:1.85;box-shadow:0 2px 8px rgba(0,0,0,0.05);';
      b.innerHTML = '<div style="font-weight:bold;font-size:14px;margin-bottom:6px;">🧭 未能获取到设备数据，请按你的设备类型选择：</div>'
        + '<div>• 如果您的路由器是<b>中兴在售的家用路由器</b>，您可以联系开发者排查原因：使用 Chrome 浏览器的 <b>F12 → 网络（Network）</b> 抓包发给我适配，或者直接私下协助。</div>'
        + '<div>• 如果您使用的是<b>运营商定制路由器</b>，适配起来通常比较简单，只需要发送抓包文件，走完路由器后台各界面流程。</div>'
		    + '<div>• 如果您在电脑上使用正常，却无法在 Android 手机上使用，请下载收录本文的阅读器，另用<a href="https://github.com/ucxn/ZTE-Stat_Max#问题排查" target="_blank" rel="noopener" style="color:#0059fa;font-weight:bold;text-decoration:none;"><b>App</b>并查看</a>相应下载说明。</div>'  
        + '<div>• 如果您使用的是<b>光猫之类的非消费级路由器</b>，您可以尝试打开 <a href="https://github.com/ucxn/Bro-Stat/blob/main/.github/Install.md" target="_blank" rel="noopener" style="color:#0059fa;font-weight:bold;text-decoration:none;">Bro-Stat 项目</a>，安装其兼容版本。</div>'
        + '<div>• 若兼容版本安装以后仍然无效，请联系开发者，并使用<b>视频/屏幕连线</b>的方式进行协助。</div>';
    }
    ac.parentNode.insertBefore(b, ac);
  };
  // ---- 面板未激活时的“精准节拍”：每 3 秒一帧，按固定锚点排程以避免定时器漂移 ----
  window.startGegePrecisionEngine = function () {
    if (window.gegeTimerStarted || window.gegeBActivated) return;
    window.gegeTimerStarted = !0;
    window.gegeSyncAnchor = performance.now();
    window.gegeTickCount = 0;
    window.scheduleNextGegeTick();
  };
  window.scheduleNextGegeTick = function () {
    if (window.gegeBActivated) return;
    window.gegeTickCount++;
    let dl = (window.gegeSyncAnchor + window.gegeTickCount * 3000) - performance.now();
    if (dl < 0) { // 落后了（标签页被挂起等）：重置锚点，从现在起重新计拍
      window.gegeSyncAnchor = performance.now();
      window.gegeTickCount = 0;
      dl = 3000;
    }
    window.gegeMasterTimer = setTimeout(() => {
      rSD().finally(() => {
        window.scheduleNextGegeTick();
      });
    }, dl);
  };
  // ---- B 引擎：一个节拍里把 WAN、LAN、Mesh 隐藏设备的数据凑齐，再交给 rSD ----
  // fW = false 时只刷新 LAN（WAN 沿用 rSD 上一次缓存的文本）
  async function eBET(fW = !0) {
    if (window.gegeEngineRunning) return;
    window.gegeEngineRunning = !0;
    try {
      const ts = Date.now();
      let wT = "", wST = null, cDC = window.gegeLastDevCount;
      // ---- 1. WAN 文本，顺便取在线设备数 ----
      if (fW) {
        wT = await gWT();
        wST = performance.now();
      } else wT = window.__gLWT || "";
      if (wT) {
        if (!wanCompat) {
          const i = wT.indexOf('<ParaName>AccessDevNum</ParaName>', wT.indexOf('<OBJ_HOME_BASICINFO_ID>')); // rSD 还要整段解析同一份文本，这里只取一个数
          cDC = i < 0 ? -1 : parseInt(wT.slice(wT.indexOf('<ParaValue>', i) + 11)) || -1;
        } else if (wanCompat.cK) {
          cDC = +((parseXml(wT, wanCompat.n)[0] || {})[wanCompat.cK] || -1) || -1;
        }
      }

      // ---- 2. LAN 设备列表 ----
      // 把一台设备拼成官方 <Instance> 结构，让“大包接口”和“Mesh 狙击”的结果可以复用同一套解析路径：不去影响本人自用的非Mesh路径的性能，避免重构已有的底层单位等逻辑。
      let lT = "", lF = window.gegeLastLanFingerprint, lST = null;
      if (CONFIG.forceMeshMode === 2) {
        const liR = await fetch(`/?_type=vueData&_tag=localnet_lan_info_lua&_=${ts}`);
        if (liR.ok) {
          const dL = parseXml(await liR.text(), "OBJ_LAN_INFO_ID", RX_BIG_LAN), iI_arr = [], mA = [], nHD = Object.create(null);
          lST = performance.now();
          cDC = 0;
          uRSSI(dL);
          dL.forEach(d => {
            if (d.Active !== '0' && d.MACAddress && d.MACAddress !== "00:00:00:00:00:00") {
              cDC++;
              const m = nM(d.MACAddress), bN = d.DevName || d.HostName || d.DisplayedPictureName || d.AliasName || "未知设备";
              let bI = d.Interface || "";
              if (d.IFAliasName === 'SSID1') bI = 'wl0';
              else if (d.IFAliasName === 'SSID5') bI = 'wl4';
              mA.push(m);
              if (d.DevMeshType === '3') nHD[m] = {
                name: bN,
                iface: bI,
                origMac: d.MACAddress
              };
              iI_arr.push(`<Instance><ParaName>MACAddress</ParaName><ParaValue>${escapeHTML(m)}</ParaValue><ParaName>IPAddress</ParaName><ParaValue>${d.IPAddress||""}</ParaValue><ParaName>AliasName</ParaName><ParaValue>${escapeHTML(bN)}</ParaValue><ParaName>HostName</ParaName><ParaValue>${escapeHTML(bN)}</ParaValue><ParaName>Interface</ParaName><ParaValue>${escapeHTML(bI)}</ParaValue><ParaName>UpRate</ParaName><ParaValue>${d.UploadSpeed||0}Kbps</ParaValue><ParaName>DownRate</ParaName><ParaValue>${d.DownloadSpeed||0}Kbps</ParaValue><ParaName>UpThroughput</ParaName><ParaValue>${(+d.BytesSend || 0) * 0.001}</ParaValue><ParaName>DownThroughput</ParaName><ParaValue>${(+d.BytesReceived || 0) * 0.001}</ParaValue><ParaName>OnlineDuration</ParaName><ParaValue>${+(d.OnlineTime || d.OnlineTimes || 0)}</ParaValue></Instance>`);
            }
          });
          window.gegeHiddenDevices = nHD;
          lT = `<ajax_response_xml_root><OBJ_CLIENTS_ID>${iI_arr.join('')}</OBJ_CLIENTS_ID></ajax_response_xml_root>`;
          lF = mA.sort().join('|'); // MAC 已在上面的循环里取好，不再对拼出来的串跑正则
        }
      }
      else {
        lT = await gLT(ts);
        if (lT) {
          lST = performance.now();
          RX_MAC.lastIndex = 0; const mA = []; let mm;
          while ((mm = RX_MAC.exec(lT)) !== null) mA.push(nM(mm[1]));
          lF = mA.sort().join('|');
        }
      }
      // ---- 3. 设备集合变化时，用官方拓扑接口核对 Mesh 子节点数量，必要时拉一次大包 ----
      if (cDC !== window.gegeLastDevCount || lF !== window.gegeLastLanFingerprint) {
        if (CONFIG.forceMeshMode !== 2) {
          let mDC = null;
          try {
            const tR = await fetch(`/?_type=vueData&_tag=vue_topo_data&_=${ts}`);
            if (tR.ok) {
              mDC = JSON.parse(await tR.text()).agentlay1?.reduce((s, a) => s + (+(a.accdevCount) || 0), 0) || 0;
            }
          } catch(e) {console.warn(`[哥哥科技] Mesh狙击失败`, e.message);}
          window.gegeLastDevCount = cDC;
          window.gegeLastLanFingerprint = lF;
          if (mDC !== null) {
            if (lF) for (const m in window.gegeHiddenDevices) if (lF.includes(m)) {
              delete window.gegeHiddenDevices[m];
              window.gegeForceUIRedraw = !0;
            }
            window.gegeLastMeshDevCount = mDC;
            if (mDC === 0) {
              for (const m in window.gegeHiddenDevices) {
                if (window.gegeHiddenDevices[m]?.mesh) {
                  delete window.gegeHiddenDevices[m];
                  window.gegeForceUIRedraw = !0;
                }
              }
            }
            else if (mDC !== Object.values(window.gegeHiddenDevices).reduce((n, d) => n + (d?.mesh ? 1 : 0), 0)) await getBigLan(); // 数量对不上：拉一次大包重新识别
            if (!Object.keys(window.gegeHiddenDevices).length) document.getElementById('gege-mesh-badge')?.remove();
          }
        }
        else {
          window.gegeLastDevCount = cDC;
          window.gegeLastLanFingerprint = lF;
        }
      }
      // ---- 4. 逐个“狙击”隐藏设备：用按 MAC 查询的详情接口补上它们的速率，并入设备列表文本 ----
      if (CONFIG.forceMeshMode !== 2) {
        let iI = '';
        for (const m in window.gegeHiddenDevices) {
          try {
            const mt = window.gegeHiddenDevices[m];
            if (!mt?.origMac) continue;
            const sR = await fetch(`/?_type=vueData&_tag=localnet_lan_detailinfo_lua&MACAddress=${encodeURIComponent(mt.origMac)}&_=${Date.now()}`);
            if (!sR.ok) continue;
            const sD = parseXml(await sR.text(), "OBJ_LANINFO_BYMAC", RX_BYMAC)[0];
            if (sD) iI += `<Instance><ParaName>MACAddress</ParaName><ParaValue>${escapeHTML(m)}</ParaValue><ParaName>IPAddress</ParaName><ParaValue>${sD.IPAddress||""}</ParaValue><ParaName>AliasName</ParaName><ParaValue>${escapeHTML(mt.name)}</ParaValue><ParaName>HostName</ParaName><ParaValue>${escapeHTML(mt.name)}</ParaValue><ParaName>Interface</ParaName><ParaValue>${escapeHTML(mt.iface)}</ParaValue><ParaName>UpRate</ParaName><ParaValue>${sD.UploadSpeed||0}Kbps</ParaValue><ParaName>DownRate</ParaName><ParaValue>${sD.DownloadSpeed||0}Kbps</ParaValue><ParaName>UpThroughput</ParaName><ParaValue>${(+sD.BytesSend || 0) * 0.001}</ParaValue><ParaName>DownThroughput</ParaName><ParaValue>${(+sD.BytesReceived || 0) * 0.001}</ParaValue><ParaName>OnlineDuration</ParaName><ParaValue>${+(sD.OnlineTimes || 0)}</ParaValue></Instance>`;
          }
          catch (e) {
            console.warn(`[哥哥科技] Mesh狙击失败(MAC:${m})`, e.message);
          }
        }
        if (iI) lT = lT.replace('</OBJ_CLIENTS_ID>', `${iI}</OBJ_CLIENTS_ID>`); // 直接传字符串，不用回调闭包省对象分配；现实没人给路由器里的设备起名带 $&
      }
      // ---- 5. 交付：更新 LAN 缓存，并（需要时）带着预取的 WAN 文本触发一次采样 ----
      if (lT.includes('<OBJ_CLIENTS_ID>')) { lCxt = lT; lCxtT = lST; }
      if (fW) await rSD(wT, wST);
    }
    catch (e) {
      console.warn("[哥哥科技] B版主引擎中断(将重试):", e.message);
    }
    finally {
      window.gegeEngineRunning = !1;
    }
  }
  // ---[S]------------------------ 启动和循环 ------------------------

  const gegeBoot = () => {
    setTimeout(() => { // 兜底：加载一分钟后，若官方页面一次相关 XHR 都没触发过引擎，就主动启动
      if (!window.gegeTimerStarted && window.startGegePrecisionEngine) window.startGegePrecisionEngine();
    }, 60000);
    // 悬浮按钮：强制模式；或 injectMode > 0 且访问的是常见网关地址（x.x.x.0~5、x.x.x.254 或 zte.home）
    if (CONFIG.injectMode === 3 || CONFIG.injectMode > 0 && /\.[0-5]$|\.254$|^zte\.home$/.test(location.hostname)) {
      if (window.createGegeFloatingBtn) window.createGegeFloatingBtn();
    }
    if (CONFIG.injectMode !== 3) {
      let dC = 0;
      const mO = setInterval(() => {
        if (document.querySelector('.menu_items div')) {
          clearInterval(mO);
          iGM();
        if (CONFIG.injectMode === 2 && window.createGegeFloatingBtn) window.createGegeFloatingBtn();
        }
        else if (++dC > 200) {
          clearInterval(mO);
        }
      }, 300);
    }
  };
  document.readyState === 'complete' ? gegeBoot() : window.addEventListener('load', gegeBoot);
})();

/* ==UserConfig==
模式:
  readSaveData:
    title: "历史记录"
    description: "脚本启动时积分来源"
    type: select
    default: "3：启动时用后台临时值充当积分"
    values: ["0：新局模式", "1：从路由器后台读档（继承基线）", "2：从本地长期历史读档（自动保存）", "3：启动时用后台临时值充当积分"]
  lanPortMode:
    title: "物理网口"
    description: "各物理网口的显示方式"
    type: select
    default: "1：底部追加显示"
    values: ["0：关闭", "1：底部追加显示", "2：WAN 高速接管主线"]
  forceMeshMode:
    title: "Mesh 探测"
    description: "遇到阉割固件、不出数据时选 2"
    type: select
    default: "1：n 秒智能等待（默认）"
    values: ["0：官方拓扑驱动", "1：n 秒智能等待（默认）", "2：强制大包抓取（会改变 LAN 时率）"]
  calcMode:
    title: "上下行显示"
    description: "上行与下行的比较方式"
    type: select
    default: "1：上行/下行倍数"
    values: ["0：上行占总和比例", "1：上行/下行倍数"]
  uiLayout:
    title: "面板布局"
    description: "悬浮面板的信息密度"
    type: select
    default: "1：详细紧凑版（驾驶舱）"
    values: ["0：经典版", "1：详细紧凑版（驾驶舱）", "2：详细平铺版（报表流）"]
  injectMode:
    title: "UI 注入"
    description: "面板显示在哪里"
    type: select
    default: "1：优先，10 秒悬浮舱（D）"
    values: ["0：原生侧边栏（1 分钟）", "1：优先，10 秒悬浮舱（D）", "2：联动模式", "3：强制模式"]
阈值:
  ratioExtremeUp:
    title: "极端上传"
    description: "上行/下行倍数超过此值判为极端上传（10 即 >1000%）"
    type: number
    default: 10
  ratioWarnUp:
    title: "重度上传警告"
    description: "上行/下行比值超过此值警告（0.07 即 >7%）"
    type: number
    default: 0.07
  ratioExtremeDown:
    title: "极端下载"
    description: "上行/下行比值低于此值判为极端下载（0.01 即 <1%）"
    type: number
    default: 0.01
  ratioThreshold:
    title: "上传占比报警"
    description: "仅「上下行显示」选占比模式时有效"
    type: number
    default: 7
    unit: "%"
节奏:
  portInterval:
    title: "物理网口刷新"
    description: "物理网口速率的刷新间隔"
    type: number
    default: 1
    min: 0.2
    unit: "秒"
  wanRefreshInterval:
    title: "WAN 刷新"
    description: "外网口刷新间隔，通常是主时钟周期"
    type: number
    default: 3
    min: 0.25
    unit: "秒"
  lanRefreshInterval:
    title: "LAN 刷新"
    description: "局域网刷新间隔，用于补偿评估 0 到唤醒期间的流量"
    type: number
    default: 6
    min: 0.5
    unit: "秒"
  外网计数器:
    title: "外网字节计数器"
    description: "读取外网字节数用的接口；自动探测失败即关闭"
    type: select
    default: "auto：自动探测，失败即关"
    values: ["auto：自动探测，失败即关", "0：关闭", "1：vue_mainwan_data", "2：home_internetreg"]
  外网计数器刷新:
    title: "外网计数器刷新"
    description: "两次采样间的流量不能超过 4 GiB 的一圈，千兆满速别超过 30 秒"
    type: number
    default: 10
    min: 1
    unit: "秒"
周期:
  周期类型:
    title: "统计周期"
    description: "到点自动清零并导出；不散场则不开启此功能"
    type: select
    default: "不散场：不开启周期重置与自动导出"
    values: ["M：每月", "W：每周", "D：固定天数", "不散场：不开启周期重置与自动导出"]
  周_天设置:
    title: "周期锚点"
    description: "M：1~31 号 | W：0~6（周日~周六） | D：间隔天数（如 7）"
    type: number
    default: 6
  基准日期:
    title: "基准日期"
    description: "仅「固定天数」有效；填任意一个历史周期的零点，格式 YYYY-MM-DD"
    type: text
    default: "2027-03-01"
  报告时间:
    title: "提示时间"
    description: "相对周期零点的偏移分钟数；-4320 即提前 3 天"
    type: number
    default: -720
    unit: "分钟"
  自动导出:
    title: "强制导出"
    description: "相对周期零点的偏移分钟数；周六锚点配 -180 即周五 21:00 导出清零"
    type: number
    default: -180
    unit: "分钟"
  时区补偿:
    title: "时区补偿"
    description: "毫秒；默认 28800000 即 UTC+8"
    type: number
    default: 28800000
    unit: "毫秒"
  WAN速率序列自动导出:
    title: "WAN 速率序列导出"
    description: "开启后每 8192 个采样点（约 6.8 小时）自动下载一份速率序列；需在浏览器里允许本站自动下载"
    type: checkbox
    default: false
  物理WAN速率序列自动导出:
    title: "物理 WAN 速率序列导出"
    description: "开启后每 86400 个采样点（默认 1 秒间隔即整 24 小时）自动下载一份物理 WAN 速率序列；需开启物理网口并允许本站自动下载"
    type: checkbox
    default: false
算法:
  信号强度刷新周期:
    title: "信号强度刷新（2ⁿ 帧）"
    description: "填次方数 n，实际每 2ⁿ 帧刷新一次（0=不主动刷新，4=16帧，5=32帧，6=64帧，8=256帧）"
    type: number
    default: 5
    max: 23
  盲漫游:
    title: "盲漫游拦截"
    description: "AP/有线桥接模式下，无线设备被主路由识别为有线设备时选 1"
    type: select
    default: "auto：自动判断"
    values: ["auto：自动判断", "0：关闭", "1：开启"]
  宽带最大外网下行速率:
    title: "最大下行速率"
    description: "略大于真实宽带下行带宽，支持小数"
    type: number
    default: 2400
    min: 0
    unit: "Mbps"
  宽带最大外网上行速率:
    title: "最大上行速率"
    description: "略大于真实宽带上行带宽（如50兆或许可填51.5）"
    type: number
    default: 300
    min: 0
    unit: "Mbps"
==/UserConfig== */