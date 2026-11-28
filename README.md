# 文件分享站（Prisma Compute 免费版）

一个跑在 [Prisma Compute](https://www.prisma.io/compute) 免费档上的文件分享站：上传文件生成分享链接，别人点开就能下载。文件存在 Prisma 桶存储（S3）里，文件名等信息存在自带的 Postgres 里，不用自己买服务器，不用绑卡。

免费档额度（每月重置）：100 万次请求、360 GB·小时内存、4 个活跃 vCPU·小时、10GB 出站流量；文件存在桶存储里（免费额度官方未公布），不占数据库 2GB。额度用完应用会暂停到下月，不会扣费。

## 部署步骤（全程点鼠标）

1. 点右上角 **Fork**，把这个仓库复制到你自己的 GitHub 账号下。
2. 打开 https://www.prisma.io/compute ，点 **Get Started**，用 GitHub 或 Google 账号注册（免费，不用绑卡）。
3. 进控制台后点 **New Project**，选手动方式（不要选模板），给项目起个名字。
4. 选地区：离你近的就行，国内用户选 **Singapore（新加坡）** 或 **Tokyo（东京）**。
5. 点 **Install Prisma on GitHub**，授权并选择你刚 Fork 的这个仓库。
6. 点 **Create project and continue** 开始构建；出现黄色提醒时点 **Finish setup**，把 Prisma 发来的合并请求合并掉。
7. 等状态变成 **Live**，点开访问链接，就是你的文件分享站。

## 使用

- 把文件拖进页面（或点击选择），上传成功后在列表里点「复制链接」发给别人，对方点开就能下载。
- 图片、视频、音频、PDF、文本文件可以点「预览」直接在页面里看（视频能拖进度条），不用先下载。
- 单个文件上限 1GB（建议 100MB 以内，传得更快更稳）；桶存储免费额度官方未公布；每月下载流量 10GB，超了当月暂停、下月恢复。
- 注意：知道链接的人都能上传和下载，别把网址到处公开。

## 自定义域名（可选）

控制台左侧 **Apps → 你的项目 → Domains（Routing URLs）→ Add**，填你的域名（比如 `share.你的域名`），按提示在域名服务商处添加一条 TXT 记录和一条 CNAME 记录（用 Cloudflare 的话，代理状态先关掉选「仅 DNS」），回来刷新验证通过就能用自己的域名访问。每个服务最多绑 3 个域名。

## 本地运行（开发者）

```bash
npm install
npm run build
npx prisma dev
```
