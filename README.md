# 凡人修仙传

无限成长的中文挂机修仙游戏。取一个道号，此后引气、参悟、斗法、探秘、入宗、炼丹、炼器、换装和轮回均自动进行。进度条展示角色此刻正在做的事，游历页保留最近的修仙见闻及历世统计。

## 开始修行

需要 Node.js 22 或更新版本。启动命令会先生成静态站点，默认监听 3000 端口。修改源码后重新运行构建并刷新页面，新版本的离线缓存会在旧页面全部关闭后接管。

```sh
npm ci
npm run dev
```

iPhone 用户可在 Safari 通过「分享」→「添加到主屏幕」安装。首次在线加载后，在「存档」页看到「离线资源已备妥」，即可断网重开。首次加载和安装需要 HTTPS，本机开发可使用 localhost。

## 离线、数值与存档

- 在线和离线调用同一个确定性模拟器。每段以突破、寿元耗尽或结算终点为界，斗法收益、探索掉落、任务、炼丹、炼器等按周期及余数统计。找突破时点使用二分搜索。只有近期普通日志和有界数量的重大事件需要生成文本。
- 关页或切到后台时保存进度，回归时用本机时钟计算全部经过时间。较长推演在 Web Worker 中运行。离线收益不封顶。浏览器回拨时先保留现有进度，时钟追上后再续算。
- 修为、灵石等资源按整数精确累计，战力以整数系数和独立十进制指数表示。境界从凡人到道祖各分四层，此后继续生成新境界。突破失利会损失部分本层修为，连续失利后有保底。寿元耗尽自动转世，保留部分境界、法器、资源和永久轮回道蕴。
- 道籍保存在当前设备及浏览器来源，包含校验和与一份滚动备份。主档损坏时自动尝试备份。「存档」页支持文件导出、预览导入及手动恢复备份。清理浏览器数据、换设备或换域名前，先导出道籍。

## 测试

```sh
npm test
npx playwright install chromium webkit
TEST_WEBKIT=1 npm run test:browser
npm run build
```

浏览器测试使用 GitHub Pages 风格的 `/idle-rpg/` 子路径，验证桌面与手机竖屏、自动成长、Service Worker 断网重开、一年离线推演，以及道籍导入、导出和恢复。可通过 `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` 使用已有 Chromium。GitHub Actions 还会通过 iPhone 设备配置运行 WebKit 测试，真机 Safari 的主屏幕安装可按上面的说明操作。

## GitHub Pages 部署

1. 在 GitHub 仓库打开 **Settings → Pages**，将 **Source** 设为 **GitHub Actions**。
2. 将代码推送或合并到 `main`。也可在 **Actions → 测试与部署 GitHub Pages → Run workflow** 选择 `main` 手动运行。
3. 工作流会检查公开 HTTPS 页面、安装清单和 Service Worker。部署通过后，在工作流的 `github-pages` 环境查看实际网址。此仓库的标准项目网址为 `https://zhrnb666.github.io/idle-rpg/`。
4. 初次访问时保留项目网址末尾的斜杠。静态资源、Manifest 和 Service Worker 均使用相对路径，支持项目子路径及自定义域名。

手动部署时可上传 `npm run build` 生成的整个 `dist/` 目录。游戏运行不需要 Node.js 服务、账号或付费 API。
