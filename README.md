# AI Image Gen

> 基于通义万相（Qwen / DashScope）的 AI 文本生成图像应用，输入文字描述即可实时生成 1024×1024 高质量图片。

## 演示

🔗 **在线体验**: [ai-image-gen-lemon.vercel.app](https://ai-image-gen-lemon.vercel.app)

![screenshot](screenshot.png)

## 功能

- **文本转图像** — 输入任意描述，AI 在 ~10 秒内生成对应图片
- **6 种风格** — 写实、动漫、油画、水彩、像素、3D 渲染
- **历史画廊** — 自动保存生成记录，点击可回看或回填 prompt
- **一键下载** — 生成后直接下载 PNG 图片
- **响应式设计** — 深色主题，手机 / 平板 / 桌面全适配
- **生成耗时显示** — 实时展示每次生成的用时

## 技术栈

| 层面 | 技术 |
|------|------|
| 前端框架 | React 19 + Vite |
| 样式 | Tailwind CSS v4 |
| 图标 | 自定义 SVG 组件 |
| AI 后端 | 阿里云 DashScope（通义万相 wanx2.1-t2i-turbo） |
| 部署 | Vercel（Serverless Functions + 静态托管） |

## 架构

```
浏览器 ←→ Vercel 静态托管 (dist/)
         ↕
浏览器 ←→ /api/dashscope → Vercel Serverless Function → DashScope API
```

- 开发环境：Vite dev server + proxy（API Key 在 .env）
- 生产环境：Vercel Serverless Function 注入 API Key，浏览器不可见

## 本地运行

```bash
# 1. 安装依赖
npm install

# 2. 创建 .env 文件，填入 DashScope API Key
echo "QWEN_API_KEY=sk-xxxxxxxx" > .env

# 3. 启动开发服务器
npm run dev
```

访问 `http://localhost:5173`

## 项目结构

```
ai-image-gen/
├── api/
│   └── dashscope.js       # Vercel Serverless 代理函数
├── src/
│   ├── App.jsx            # 主组件
│   ├── index.css          # 全局样式 + Tailwind
│   └── main.jsx           # 入口
├── vercel.json            # Vercel 部署配置
├── vite.config.js         # Vite 配置（含开发代理）
└── package.json
```

## License

MIT
