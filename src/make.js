// node make.js <focus ids...>  -> out/<Title>_Tracker.xlsx with default answers
const ExcelJS = require('exceljs'), P = require('./core.js'), fs = require('fs');
fs.mkdirSync('out', { recursive: true });
(async () => { for (const id of process.argv.slice(2)) {
  const a = P.defaults(); a.focus = [id];
  if (P.BYID[id].band === 'F–2') a.levels = a.levels.filter(l => /Prep|Year [12]$/.test(l.lv));
  const wb = P.buildWorkbook(ExcelJS, a);
  const f = 'out/' + P.BYID[id].t.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_Tracker.xlsx';
  await wb.xlsx.writeFile(f); console.log(f);
} })();
