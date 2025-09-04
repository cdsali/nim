const PDFMerger = require('pdf-merger-js').default;
const path = require('path');

async function testMerge() {
  const merger = new PDFMerger();

  const folderPath = 'C:/Users/Desktop-150/Desktop/traitement_app/backend2/aadl_backend/routes/traitement/uploads/documents/Adrar/30618';

  const files = [
    'certaficat_residance-1.pdf',
    'declaration_sur_lhonneur_conjointement-1.pdf',
    'res.pdf',
    'res1 (2).pdf'
  ];

  for (const file of files) {
    const filePath = path.join(folderPath, file);
    console.log("Adding file:", filePath);
    merger.add(filePath);
  }

  const mergedBuffer = await merger.saveAsBuffer();
  console.log("Merged PDF length:", mergedBuffer.length);

  const fs = require('fs');
  fs.writeFileSync("merged_output_test.pdf", mergedBuffer);
  console.log("Merged PDF saved as merged_output_test.pdf");
}

testMerge();
