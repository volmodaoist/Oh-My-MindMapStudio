import test from "node:test";
import assert from "node:assert/strict";
import { FolderEntryKind } from "@/src/domain/folders";
import { fileDisplayIcon } from "@/src/view/components/icons/file-icons";
test("文件夹、Markdown、PDF 与代码文件有不同类型或配色，保留自定义图标", () => {
  assert.equal(fileDisplayIcon("folder", FolderEntryKind.Folder).value, "lucide:folder");
  assert.notDeepEqual(
    fileDisplayIcon("a.md", FolderEntryKind.File),
    fileDisplayIcon("a.pdf", FolderEntryKind.File),
  );
  assert.notDeepEqual(
    fileDisplayIcon("a.ts", FolderEntryKind.File),
    fileDisplayIcon("a.js", FolderEntryKind.File),
  );
  assert.equal(fileDisplayIcon("a.md", FolderEntryKind.File, "emoji:🍀").value, "emoji:🍀");
  assert.equal(fileDisplayIcon("a.bin", FolderEntryKind.File).value, "lucide:file");
});
