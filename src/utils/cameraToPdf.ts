import { jsPDF } from 'jspdf';

export interface CameraPdfMeta {
  docType: 'PP' | 'RIKSAMA';
  docNumber: string;
  tanggal: string;
  kodeOk?: string;
  unitKerja?: string;
  uploadedBy?: string;
}

interface LoadedImageData {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Load an image File into an HTMLImageElement and render it onto an offscreen canvas
 * as a clean, normalized JPEG data URL (corrects orientation, scales down oversized phone photos
 * to crisp A4-print resolution so PDF stays fast and lightweight for Google Drive sync).
 */
function normalizeImageForPdf(file: File, maxDimension = 1800, quality = 0.86): Promise<LoadedImageData> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error(`Gambar ${file.name} tidak dapat dibaca.`));
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas browser tidak tersedia untuk konversi PDF.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve({ dataUrl, width: targetW, height: targetH });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Gagal memproses foto kamera (${file.name}).`));
    };
    img.src = objectUrl;
  });
}

export function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|bmp|heic|heif)$/i.test(file.name);
}

/**
 * Convert one or more camera photos (or uploaded images) into a single,
 * official HSE K3 stamped A4 PDF File ready for Google Drive & Spreadsheet archival.
 */
export async function convertImagesToStampedPdfFile(
  imageFiles: File[],
  meta: CameraPdfMeta
): Promise<File> {
  if (imageFiles.length === 0) {
    throw new Error('Tidak ada foto yang dipilih untuk dikonversi menjadi PDF.');
  }

  const normalized = await Promise.all(imageFiles.map((f) => normalizeImageForPdf(f)));
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const headerH = 22;
  const footerH = 11;
  const usableW = pageW - marginX * 2;
  const usableH = pageH - headerH - footerH - 8;

  const titleLabel =
    meta.docType === 'PP'
      ? 'DOKUMEN PERMINTAAN PEMBELIAN (PP) KE P2B — ARSIP DIGITAL K3'
      : 'BERITA ACARA RIKSAMA & PENERIMAAN APD — STANDAR SMK3 PP 50/2012';

  const safeDocNum = (meta.docNumber || 'TANPA-NOMOR')
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const safeDate = (meta.tanggal || new Date().toISOString().slice(0, 10)).replace(/[^0-9-]/g, '');
  const fileName = `${meta.docType}_${safeDocNum || 'DOC'}_${safeDate}.pdf`;
  const stampedAt = new Date().toLocaleString('id-ID');

  normalized.forEach((imgData, idx) => {
    if (idx > 0) doc.addPage();

    // Top Official HSE Header Bar
    doc.setFillColor(11, 31, 48); // #0B1F30
    doc.rect(0, 0, pageW, headerH, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(titleLabel, marginX, 8.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const metaLine = [
      `No. Dokumen: ${meta.docNumber || '-'}`,
      `Tanggal: ${meta.tanggal || '-'}`,
      meta.kodeOk ? `Kode OK: ${meta.kodeOk}` : '',
      meta.unitKerja ? `Unit: ${meta.unitKerja}` : '',
    ]
      .filter(Boolean)
      .join('   |   ');
    doc.text(metaLine.slice(0, 115), marginX, 14.5);

    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Konversi Otomatis Kamera/Foto ke PDF · ISO 45001:2018 & SMK3 6.1.6`,
      marginX,
      19.3
    );

    // Subtle Frame for Photo
    const ratio = Math.min(usableW / imgData.width, usableH / imgData.height);
    const drawW = imgData.width * ratio;
    const drawH = imgData.height * ratio;
    const drawX = marginX + (usableW - drawW) / 2;
    const drawY = headerH + 4 + (usableH - drawH) / 2;

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.rect(drawX - 1, drawY - 1, drawW + 2, drawH + 2);
    doc.addImage(imgData.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');

    // Bottom Footer
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageH - footerH, pageW - marginX, pageH - footerH);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Diunggah: ${stampedAt}${meta.uploadedBy ? ` oleh ${meta.uploadedBy}` : ''}`,
      marginX,
      pageH - 5
    );
    doc.text(
      `Halaman ${idx + 1} dari ${normalized.length}`,
      pageW - marginX,
      pageH - 5,
      { align: 'right' }
    );
  });

  const pdfBlob = doc.output('blob');
  return new File([pdfBlob], fileName, {
    type: 'application/pdf',
    lastModified: Date.now(),
  });
}
