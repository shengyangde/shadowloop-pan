# ShadowLoop 云盘资源库

一个纯静态的云盘分享目录，支持分类、标签、搜索、收藏、排序、网格/列表视图和资源详情。

线上地址：https://pan.shadowloop.localhost.cc/

## 功能

- 分类：学习资源、影视资源、剪辑教程、软件工具、设计素材、AI 资源
- 关键词搜索
- 标签筛选
- 本地收藏（localStorage）
- 推荐、更新时间和名称排序
- 网格与列表视图
- 资源详情弹窗
- 深色/浅色主题
- 桌面和移动端响应式布局

## 修改资源

所有资源都在 `resources.js` 中。示例：

```js
{
  id: "python-zero-to-project",
  title: "Python 零基础到项目实战",
  category: "learning",
  tags: ["Python", "零基础", "编程"],
  platform: "百度网盘",
  size: "3.8 GB",
  format: "视频 + 课件",
  level: "入门",
  updated: "2026-12-08",
  description: "资源说明",
  url: "https://pan.example.com/s/xxxx",
  featured: true
}
```

字段说明：

- `category` 必须对应 `categories` 中的 `id`
- `url` 为空时显示“链接待补充”
- `featured: true` 会在推荐排序中靠前
- `updated` 使用 `YYYY-MM-DD` 格式

## 本地预览

```powershell
cd D:\chatgpt\shadowloop-pan
python -m http.server 8090 --bind 127.0.0.1
```

打开：http://127.0.0.1:8090/

## GitHub Pages

仓库：https://github.com/shengyangde/shadowloop-pan

发布分支：`main`，目录 `/ (root)`。

自定义域名文件：

```text
CNAME
pan.shadowloop.localhost.cc
```

## 合规提醒

仅分享你有权公开传播的文件或链接。不要公开分享含有个人信息、付费内容、盗版影视或未经授权课程的文件。
