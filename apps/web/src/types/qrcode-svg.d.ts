declare module "qrcode-svg" {
  export interface QRCodeOptions {
    content: string;
    padding?: number;
    width?: number;
    height?: number;
    color?: string;
    background?: string;
    ecl?: "L" | "M" | "Q" | "H";
    join?: boolean;
    xmlDeclaration?: boolean;
    container?: "svg" | "svg-viewbox" | "g" | "none";
  }

  export default class QRCode {
    constructor(options: string | QRCodeOptions);
    svg(): string;
  }
}
