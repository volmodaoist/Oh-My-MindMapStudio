
/**
 * 插件自带的脑图图标：Phosphor 的 tree-structure（MIT），
 * 形状是一个节点向右分出两个子节点，正是脑图的样子。
 * 自己注册而不是借用 Lucide 的 git-fork，一来语义准确，二来不依赖任何主题或图标插件。
 */
export const MINDMAP_ICON = "mindmap-tree";

/**
 * 写进笔记 `icon` 属性时用的值。Notebook Navigator 只有走 `lucide:` 这一分支才会
 * 调用 Obsidian 的图标查找，从而找到上面注册的自定义图标；裸名字会被它当成无效值丢掉。
 */
export const MINDMAP_LIST_ICON = `lucide:${MINDMAP_ICON}`;

// Phosphor 画在 256 的网格上，Obsidian 的自定义图标用 100 的网格
// 实心图标必须显式跟着 currentColor 走 —— SVG 的 fill 默认是黑色，
// 而 Obsidian 的 .svg-icon 只给 color，深色模式下就成了一坨黑。
// stroke 也一并关掉，免得被主题的 .svg-icon { stroke: currentColor } 描一圈变粗。

/**
 * 「以 Markdown 打开」按钮的图标：Lucide 的 file-text（ISC），自己注册一份。
 * 有用户反馈部分安卓版本上借用的 file-text 显示成空白、按钮点不到，自带的不受 Obsidian 版本影响。
 * Lucide 画在 24 的网格上，放大到 100；描边跟着一起放大，粗细和 Obsidian 自带图标一致
 */
export const MARKDOWN_ICON = "mindmap-markdown";

