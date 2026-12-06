import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

export const PDF_FRAME_ID = 'pos-pdf-print-frame';

// Hands a file received from the API to the browser: saved to disk or sent to the print dialog
@Injectable({ providedIn: 'root' })
export class FileOutputService {
  private readonly document = inject(DOCUMENT);
  private printUrl: string | null = null;

  download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = this.document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  // The frame stays until the next print: the browser keeps reading it while its dialog is open
  print(blob: Blob): void {
    this.document.getElementById(PDF_FRAME_ID)?.remove();
    if (this.printUrl) URL.revokeObjectURL(this.printUrl);
    this.printUrl = URL.createObjectURL(blob);

    const iframe = this.document.createElement('iframe');
    iframe.id = PDF_FRAME_ID;
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
    iframe.style.cssText =
      'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;';
    iframe.onload = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    };
    iframe.src = this.printUrl;
    this.document.body.appendChild(iframe);
  }
}
