# dsh-columba-route

DSH 插件：**科伦巴商会 · 跑商面板**。
装好后有两处入口：左侧导航的「跑商」（整页面板），以及聊天区右侧边栏的「跑商」tab（窄栏）。
直接看金线行情 Top3 与两城往返利润 Top3，参数可在面板里改。

数据来自 <https://www.resonance-columba.com/route> 的价格接口，每 90 秒缓存一次；
面板自己按站点同款算法算利润，不再需要本地跑 Python。

---

## 功能

| 模块 | 说明 |
| --- | --- |
| 金线行情 Top3 | 纯金线材各城卖价降序，显示距阈值差额；超过阈值变红并弹横幅 |
| 往返利润 Top3 | 21 城两两组合，去程 / 回程各自选进货书本数，按总利润降序 |
| 每条路线 | 总利润、去/回本数、总体力、体力消费比；展开看两程各挑了哪些货 |
| 参数设置 | 提醒阈值、去程本数、回程本数、货舱容量、贸易等级（声望）；存 localStorage |

默认值：阈值 10000、去程 5 本 / 回程 5 本、货舱 1043、声望（贸易等级）20。
活动地图 **武林源** 暂时没有复刻，固定排除。

---

## 算法口径（与 `columba_monitor/monitor.py` 一致）

- 买价 = 实时 `b` 价 × (1 − 砍价%)，卖价 = round(实时 `s` 价 × (1 + 抬价%))
- 单件利润 = 卖价 − 买价 − 目的地税 − 原产地税，**保留小数**
- 进货量 = round(基础进货量 × (100 + 100 × 交易等级加成) / 100)
- 用 `books` 本进货书时，单商品可供 = 进货量 × (books + 1)
- 按单件利润降序装满货舱，整条腿最后再取整
- 往返 = 去程 + 回程，每对城市同时试两个方向，去程永远用「去程本数」

已和站点详情弹窗逐项核对：武林源→修格里城 1 本 = 412,606，修格里城→武林源 2 本 = 393,218，完全一致。

---

## 安装

### 方式一：从 GitHub 安装（分享给别人就用这个）

1. DSH →「插件」页 →「安装第三方插件」
2. 填仓库地址：`https://github.com/Yoisa-Hiro/dsh-columba-route`
3. 安装完成后**重启 DSH**
4. 左侧导航出现第三个图标「**跑商**」，点开就是面板

### 方式二：压缩包

1. 到 [Releases](https://github.com/Yoisa-Hiro/dsh-columba-route/releases) 下载 `dsh-columba-route-0.2.0.tgz`
   （或本地 `dist\dsh-columba-route-0.2.0.tgz`）
2. 插件页 →「安装第三方插件」→「压缩包」→ 选这个文件
3. 重启 DSH

### 方式三：本地目录（改代码时用）

1. 插件页 →「本地目录」→ 填本仓库路径
2. 重启 DSH；之后改 `index.js` 要重启，改 `client.js` 刷页面即可

> 安装流程内部用 DSH 自带的 pnpm，本机不需要另装 pnpm。
> 如果提示「没有找到 pnpm」或「没有写入权限」，多半是安装源/权限问题，先看安装详情里的原因。

---

## 分享给别人

插件不是「点开就能用的网页链接」，是一个可安装的包。给对方这三个里的任意一个：

| 方式 | 你给对方什么 | 对方怎么装 |
| --- | --- | --- |
| GitHub 仓库（推荐） | `https://github.com/Yoisa-Hiro/dsh-columba-route` | 插件页 →「安装第三方插件」→ 粘贴地址 |
| Release 压缩包 | `dsh-columba-route-0.2.0.tgz` | 插件页 →「压缩包」→ 选文件 |
| npm 包 | `dsh-columba-route` | 插件页 → 粘贴包名（尚未发布） |

改完代码重新打包：

```powershell
npm pack --pack-destination dist
```

---
## 目录结构

```
columba_sidebar_plugin/
├─ index.js            宿主半端：代理价格接口 + 90 秒缓存
├─ client.template.js  浏览器半端源码（含 __DATA__ 占位）
├─ client.js           构建产物（data.json 已内联），真正被 DSH 加载
├─ data.json           静态数据：21 城 / 185 商品 / 210 条疲劳 / 等级表
├─ package.json        dsh.client 声明
├─ cordis.patch.yml    bundle 挂载声明
├─ icon.svg
└─ scripts/
   ├─ build.mjs        注入 data.json → client.js
   ├─ selftest.mjs     算法自测（可 --fake）
   └─ hosttest.mjs     宿主代理自测
```

改完 `client.template.js` 或 `data.json` 后要重新构建：

```powershell
node scripts\build.mjs
node scripts\selftest.mjs
```

---

## 接口

宿主半端注册两条通道，浏览器半端自动探测：

- `GET /api/columba-route/ping` → `{ ok, plugin, version }`
- `GET /api/columba-route/prices?ts=...` → `{ ok, stale, fetchedAt, ageSeconds, data }`

`data` 就是站点 `/api/get-prices` 的 `data`，原样透传，前端自己算。

## 已知限制

- 站点价格本身有 180 秒缓存，插件再缓 90 秒，所以最长约 4–5 分钟延迟
- 金线是合成品（Craft），只读卖价，不参与进货
- 声望按主城映射；12 个声望主城外的城市会被跳过（与站点一致）
- 没有把提醒推成系统通知：面板打开时红横幅 + 数字，关掉面板就不提醒了；
  需要系统级弹窗时仍用 `columba_monitor/monitor.py`

MIT License
