/** 文档与画布适配入口；引擎不读取或写入 Markdown 语法。 */
export {
  attributesFromCanvas,
  nodeFromCanvas,
  nodeToCanvas,
  documentFromCanvas,
  documentToCanvas,
} from "./document-projection";

export { contentOnlyDocument } from "./content-only";
