# 部署说明（端口 8099）

纯静态站点，无后端、无构建步骤。部署只需要这些文件：

```
index.html
css/        5 个 css 文件
js/         8 个 js 文件
assets/     assets/dance/ 下的 photo-01~03.jpg 与 fallback-01~03.svg
```

`image/`（原始照片）、`tools/` 不需要上传；即使上传了，下面的配置也会屏蔽它们。

---

## 方案 A：Linux 服务器 + Nginx（推荐）

1. 上传文件到服务器，例如 `/www/wwwroot/shiyan/`（目录里应直接看到 `index.html`）。
2. 放置配置：
   ```bash
   # Ubuntu / Debian / CentOS / Rocky（nginx.conf 里有 include conf.d/*.conf）
   sudo cp deploy/nginx-8099.conf /etc/nginx/conf.d/shiyan-8099.conf

   # 宝塔面板
   sudo cp deploy/nginx-8099.conf /www/server/panel/vhost/nginx/shiyan-8099.conf
   ```
3. 把配置里的 `root /www/wwwroot/shiyan;` 改成实际目录（如 `/var/www/shiyan`）：
   ```bash
   sudo sed -i 's#/www/wwwroot/shiyan#/var/www/shiyan#' /etc/nginx/conf.d/shiyan-8099.conf
   ```
4. 检查并重载：
   ```bash
   sudo nginx -t && sudo nginx -s reload
   # 或：sudo systemctl reload nginx
   ```
5. 放行 8099 端口：
   ```bash
   # Ubuntu / Debian
   sudo ufw allow 8099/tcp
   # CentOS / Rocky（firewalld）
   sudo firewall-cmd --permanent --add-port=8099/tcp && sudo firewall-cmd --reload
   ```
   云服务器还必须到控制台的 **安全组 / 防火墙** 里放行 TCP 8099。宝塔面板同时要在「安全」页面放行 8099。
6. 验证：
   ```bash
   curl -I http://127.0.0.1:8099/          # 应返回 HTTP/1.1 200 OK
   curl -I http://127.0.0.1:8099/js/app.js
   ```
   浏览器访问 `http://服务器IP:8099/`。

> 站点根目录需要让 Nginx 运行用户可读（`chmod -R a+rX /www/wwwroot/shiyan`）。
> 本配置是 `server {}` 块，**不要**整体覆盖 `/etc/nginx/nginx.conf`。

---

## 方案 B：Docker / Docker Compose（任何有 Docker 的服务器）

在项目根目录（`docker-compose.yml` 所在处）执行：

```bash
docker compose up -d          # 启动，对外 8099
docker compose ps             # 查看状态
docker compose logs -f        # 查看日志
docker compose down           # 停止
```

没有 compose 插件时用 `docker run`：

```bash
docker run -d --name shiyan-dunhuang --restart unless-stopped -p 8099:8099 \
  -v "$PWD/deploy/docker-nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
  -v "$PWD/index.html:/usr/share/nginx/html/index.html:ro" \
  -v "$PWD/css:/usr/share/nginx/html/css:ro" \
  -v "$PWD/js:/usr/share/nginx/html/js:ro" \
  -v "$PWD/assets:/usr/share/nginx/html/assets:ro" \
  nginx:1.27-alpine
```

说明：容器内 Nginx 同样监听 8099，映射 `8099:8099`；直接挂载源码目录，改完文件刷新页面即生效，无需重建镜像。同样需要在安全组放行 TCP 8099。

---

## 方案 C：没有 Nginx / 想最快跑起来

**Node 单文件服务器（零依赖，可配 pm2 常驻）：**

```bash
node deploy/server.js                 # 默认 0.0.0.0:8099
PORT=8099 HOST=0.0.0.0 node deploy/server.js
# 需要后台常驻时：
npm i -g pm2 && pm2 start deploy/server.js --name shiyan-8099 && pm2 save
```

**Windows 本机：** 双击项目根目录的 `start-8099.bat`（优先用 Node，其次用 Python），然后访问 `http://localhost:8099`。

**临时预览（任意系统有 Python 3 即可）：**

```bash
python -m http.server 8099
```

---

## 常见问题

| 现象 | 排查 |
| --- | --- |
| 外网打不开 8099，本机 `curl 127.0.0.1:8099` 正常 | 云服务器安全组 / 宝塔「安全」/ 本机防火墙未放行 TCP 8099 |
| `nginx -t` 报 `bind() to 0.0.0.0:8099 failed (98: Address already in use)` | 8099 已被占用：`sudo ss -lptn 'sport = :8099'` 找到并停掉，或换端口（同步改 `listen`） |
| `nginx -t` 报 IPv6 错误 | 配置里 `listen [::]:8099;` 默认已注释，保持注释即可 |
| 页面能开但字体/样式略不同 | 字体来自 Google Fonts，国内网络可能加载慢；页面会自动回退到系统宋体，不影响使用 |
| 更新了 JS/CSS 但看到旧版 | `index.html` 设为不缓存，`curl -I` 看资源 `Cache-Control`；强制刷新（Ctrl+F5）或换文件名带版本号 |
| 图片 404 | 确认上传了 `assets/dance/photo-01.jpg`、`photo-02.jpg`、`photo-03.jpg` |
