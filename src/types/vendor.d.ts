declare module 'mammoth' {
  export interface MammothResult<T = string> {
    value: T;
    messages: { type: string; message: string }[];
  }

  export function convertToHtml(input: {
    arrayBuffer: ArrayBuffer;
  }): Promise<MammothResult<string>>;

  export function extractRawText(input: {
    arrayBuffer: ArrayBuffer;
  }): Promise<MammothResult<string>>;
}
