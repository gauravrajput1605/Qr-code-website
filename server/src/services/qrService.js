import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import archiver from 'archiver';

export async function generateQrDataUrl(publicUrl, size = 400) {
  return QRCode.toDataURL(publicUrl, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: size,
    color: {
      dark: '#0f2b5b',
      light: '#ffffff',
    },
  });
}

export async function generateQrPngBuffer(publicUrl, size = 800) {
  return QRCode.toBuffer(publicUrl, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: size,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

export async function generateQrSvgString(publicUrl) {
  return QRCode.toString(publicUrl, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 2,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

export async function buildSingleQrPdfBuffer(item) {
  const qrPng = await generateQrPngBuffer(item.public_url, 600);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header banner
    doc.rect(36, 36, doc.page.width - 72, 64).fill('#0f2b5b');
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(item.company_name || 'Product Verification Portal', 50, 48, {
        width: doc.page.width - 100,
        align: 'center',
      });
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#cbd5e1')
      .text('AUTHENTIC PRODUCT VERIFICATION LABEL', 50, 74, {
        width: doc.page.width - 100,
        align: 'center',
      });

    // Product title & details
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(item.product_name, 36, 120, {
        width: doc.page.width - 72,
        align: 'center',
      });

    if (item.technical_name) {
      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(10)
        .text(item.technical_name, 36, 146, {
          width: doc.page.width - 72,
          align: 'center',
        });
    }

    // QR Code centered
    const qrSize = 210;
    const qrX = (doc.page.width - qrSize) / 2;
    const qrY = 175;
    doc.roundedRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 8).lineWidth(1.5).stroke('#cbd5e1');
    doc.image(qrPng, qrX, qrY, { width: qrSize, height: qrSize });

    // QR ID badge
    doc
      .fillColor('#0f2b5b')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(`QR ID: ${item.qr_code_id}`, 36, qrY + qrSize + 24, {
        width: doc.page.width - 72,
        align: 'center',
      });

    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(10)
      .text(
        `Category: ${item.category || '-'}   |   Packing: ${item.packing_size || '-'}`,
        36,
        qrY + qrSize + 44,
        { width: doc.page.width - 72, align: 'center' }
      );

    doc
      .fillColor('#64748b')
      .font('Helvetica')
      .fontSize(8)
      .text(`Scan to verify authenticity: ${item.public_url}`, 36, qrY + qrSize + 68, {
        width: doc.page.width - 72,
        align: 'center',
      });

    doc.end();
  });
}

export async function buildBulkQrPdfBuffer(items) {
  const qrBuffers = await Promise.all(
    items.map(async (item) => ({
      item,
      png: await generateQrPngBuffer(item.public_url, 400),
    }))
  );

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 30 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const cols = 3;
    const rows = 4;
    const perPage = cols * rows;
    const marginX = 30;
    const marginY = 45;
    const cellW = (doc.page.width - marginX * 2) / cols;
    const cellH = (doc.page.height - marginY - 30) / rows;

    const drawPageHeader = () => {
      doc
        .fillColor('#0f2b5b')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text('Bulk Product Verification QR Labels', marginX, 20);
      doc
        .fillColor('#64748b')
        .font('Helvetica')
        .fontSize(8)
        .text(`Generated: ${new Date().toISOString().slice(0, 10)}`, doc.page.width - 160, 22, {
          width: 130,
          align: 'right',
        });
    };

    drawPageHeader();

    qrBuffers.forEach(({ item, png }, idx) => {
      if (idx > 0 && idx % perPage === 0) {
        doc.addPage();
        drawPageHeader();
      }
      const pageIdx = idx % perPage;
      const col = pageIdx % cols;
      const row = Math.floor(pageIdx / cols);
      const x = marginX + col * cellW + 6;
      const y = marginY + row * cellH + 6;
      const boxW = cellW - 12;
      const boxH = cellH - 12;

      doc.roundedRect(x, y, boxW, boxH, 6).lineWidth(0.75).stroke('#cbd5e1');

      doc
        .fillColor('#0f2b5b')
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(item.company_name || '', x + 6, y + 8, {
          width: boxW - 12,
          align: 'center',
          ellipsis: true,
          lineBreak: false,
        });

      const qrSize = 96;
      doc.image(png, x + (boxW - qrSize) / 2, y + 22, { width: qrSize, height: qrSize });

      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(item.product_name, x + 6, y + 124, {
          width: boxW - 12,
          align: 'center',
          ellipsis: true,
          lineBreak: false,
        });

      doc
        .fillColor('#0f2b5b')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(item.qr_code_id, x + 6, y + 137, {
          width: boxW - 12,
          align: 'center',
        });

      doc
        .fillColor('#64748b')
        .font('Helvetica')
        .fontSize(7)
        .text(item.packing_size || item.category || '', x + 6, y + 150, {
          width: boxW - 12,
          align: 'center',
          ellipsis: true,
          lineBreak: false,
        });
    });

    doc.end();
  });
}

export async function buildBulkQrZipStream(items, format = 'png', res) {
  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.pipe(res);

  for (const item of items) {
    const safeName = item.product_name.replace(/[^a-zA-Z0-9_-]+/g, '_');
    if (format === 'svg' || format === 'both') {
      const svg = await generateQrSvgString(item.public_url);
      archive.append(svg, { name: `${item.qr_code_id}_${safeName}.svg` });
    }
    if (format === 'png' || format === 'both') {
      const png = await generateQrPngBuffer(item.public_url, 800);
      archive.append(png, { name: `${item.qr_code_id}_${safeName}.png` });
    }
  }

  await archive.finalize();
}
