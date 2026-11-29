/** 第一方分类契约必须使用 enum；类型级属性键映射保留原生 TypeScript 表达。 */
export const enumClassificationRule = {
  meta: {
    type: "problem",
    docs: { description: "Use named enums for finite classifications, including one-member tags" },
    schema: [],
    messages: { classification: "有限分类必须使用具名 enum，成员数量不限；调用方使用枚举成员。" },
  },
  create(context) {
    const isString = (node) =>
      node?.type === "TSLiteralType" && typeof node.literal?.value === "string";
    // Pick/Omit/Record 的属性键集合描述结构，不是业务状态。Record 的 value 不豁免。
    const propertyKeys = (node) => {
      const args = node.parent;
      if (args?.type !== "TSTypeParameterInstantiation") {
        return false;
      }
      const owner = args.parent;
      const name = owner?.typeName?.name;
      return (
        owner?.type === "TSTypeReference" &&
        ((name === "Record" && args.params[0] === node) ||
          (["Pick", "Omit"].includes(name) && args.params[1] === node))
      );
    };
    return {
      TSUnionType(node) {
        if (node.types.some(isString) && !propertyKeys(node)) {
          context.report({ node, messageId: "classification" });
        }
      },
      TSLiteralType(node) {
        if (!isString(node) || node.parent?.type === "TSUnionType" || propertyKeys(node)) {
          return;
        }
        if (
          ["TSPropertySignature", "TSTypeAliasDeclaration", "TSTypeAnnotation"].includes(
            node.parent?.type,
          )
        ) {
          context.report({ node, messageId: "classification" });
        }
      },
    };
  },
};
