# Oh-My-Mindmap-Studio

[English](README.md) · [Markdown 数据契约](docs/markdown-mindmap-standard.md) · [改造路线](docs/plans/gogoga-foundation.md)

适用于 Obsidian 的本地思维导图编辑器。在画布上编辑 Markdown，提供多种布局、键盘操作、双链、正文、批注和联系线。

当前开发分支采用 [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap) 的界面与交互引擎，再接入原文保真、共享文档会话和 H1 森林。此分支仍在开发；Obsidian 社区中的 gogoga 条目发布的是上游插件。

![分屏编辑思维导图和 Markdown，两边的修改双向同步](assets/demos/01-markdown-sync.gif)

[更多操作演示](assets/demos/README.md)

- 每个 `# 一级标题` 是独立中心，一份 Markdown 可以包含多棵树；文件名不控制中心文本。
- 新建直接生成 `.mindmap.md`，默认只有一个 H1。普通 Markdown 临时切换为导图时不补属性，实际编辑仍保存原文件正文。
- 左键默认平移，Cmd/Ctrl＋左键框选；右键划过分支处理自身、划过叶子处理直接父节点：展开目标折叠整棵子树，已折叠目标仅打开自身，Cmd/Ctrl＋右键划过删除。发光轨迹与命中提示随操作区分，松手生效，Escape 取消，一次撤销恢复整批操作。
- 左右方向、折叠和主题坐标写入 Markdown 指令。画布视口和缩略图开关保存在本设备。
- 同一文件的多个视图共用文档、撤销和保存队列。外部冲突保留一条可撤销恢复的草稿。
- 底部工具栏开关缩略图。右侧原生 Outline 区域显示可编辑树大纲，离开导图时恢复原内容。
- 正文、显式批注与隐式说明独立：编辑标题按 Enter 进入下方批注，再按 Enter 完成，也可点击已有批注原地修改；`%%note:"…"%%` 保存批注并直接显示在节点下方；原生 `[^id]` 在悬停节点时显示共享说明，编号不跳转。正文经 Obsidian 渲染；安装 Beyond-CodeTab 后支持活动标签和受控编辑，安装 TikZJax 后支持 SVG 图形。

```markdown
# React 技术体系 %%id:react;pos:0,0%%

## 基础 %%side:left;fold:1%%

- JSX
- Hooks

# Vue 技术体系 %%pos:700,100%%
```

本地构建与安装：

```sh
pnpm install
make check
make install vault="/你的/vault/目录"
```

重载 Obsidian，然后在第三方插件中启用 **Oh-My-Mindmap-Studio**。安装目录为 `.obsidian/plugins/mindmap-studio`，运行文件为 `main.js`、`manifest.json`、`styles.css`。安装前会备份旧文件，保留已有设置。

把[示例文件夹](assets/examples/)复制到 vault，可以试用 Markdown 笔记和 XMind 文件。

开发时使用 `make dev`。`pnpm run verify:navigation` 在独立 Obsidian 测试库验证导航；`pnpm run verify:plugins` 还需 Beyond-CodeTab 和 TikZJax，可用 `MINDMAP_TEST_PLUGINS` 指定其插件目录。[开发索引](.agents/index.md) 列出模块和对应测试。

项目保留 JackWei、Winter Mosquito、volmodaoist 的 MIT 版权声明和 Git 历史。旧版上游发版记录描述 gogoga 的历史，当前行为以 [Markdown 数据契约](docs/markdown-mindmap-standard.md) 为准。

社区关键词：Obsidian 插件 · Markdown 思维导图 · 本地优先 · 双向链接 · 知识管理 · PKM · XMind 风格 · 离线编辑。
