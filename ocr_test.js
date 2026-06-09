const Tesseract = require('tesseract.js');
(async () => {
  const img = 'uploads/uploaded-1780955790428-rhl1s7l7rwi-IMG_6338.jpeg'
  console.log('Recognizing', img)
  try {
    const res = await Tesseract.recognize(img, 'eng', { logger: (m) => console.log('LOG', m) })
    console.log('---TEXT START---')
    console.log(res.data.text)
    console.log('---TEXT END---')
  } catch (e) {
    console.error('OCR ERROR', e)
    process.exit(1)
  }
})()
