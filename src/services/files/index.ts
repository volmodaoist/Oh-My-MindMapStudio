/** 文件和附件持久化端口；界面捕获内容，宿主实现文件操作。 */
export interface FileRepository<File> {
  read(file: File): Promise<string>;
  readBinary(file: File): Promise<ArrayBuffer>;
  create(path: string, content: string | ArrayBuffer): Promise<File>;
  attachmentPath(name: string, sourcePath: string): Promise<string>;
  setProperty(file: File, key: string, value: string): Promise<void>;
}
