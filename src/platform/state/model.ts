/** 每文件的本地视口记录；不属于 Markdown 节点属性。 */
export interface SavedViewport {
  /** 本设备、此文件的缩略图显示偏好，不写 Markdown。 */
  minimap?: boolean;
  tx: number;
  ty: number;
  k: number;
  /** 记下时画布的宽高（旧数据没有） */
  cw?: number;
  ch?: number;
  /** 选中节点的路径 */
  sel: string | null;
  /** 最后一次记录的时间，超出 50 个时淘汰最旧的 */
  at: number;
}
