import type { Component } from "obsidian";
import { renderCodeTab, type CodeTabSession } from "@/src/infrastructure/integrations/code-tab";
import type { RendererContext } from "@/src/infrastructure/openapi/renderers";

/** 既有 CodeTab 协议接入宿主上下文；独立注册的渲染器会优先接管 tab 语言。 */
export function renderHostedCodeTab(
  context: RendererContext,
  scope: Component,
  id: string,
): Promise<CodeTabSession> {
  return renderCodeTab(
    {
      container: context.container,
      component: scope,
      id,
      source: context.source,
      sourcePath: context.sourcePath,
      readOnly: context.readOnly,
      onEditingChange: () => context.changed(),
      onChange: (expected, next) => context.onChange(expected, next),
    },
    context.signal,
    () => context.changed(),
  );
}
