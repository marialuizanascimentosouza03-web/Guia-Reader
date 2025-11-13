// Frontend-only PDF text position extractor using PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@3.8.162/build/pdf.worker.min.js';

const guideTypes = [
  "Contas de Consumo","DARF s/ Cód. Barras","DARF c/ Cód. Barras","GPS","IPTU",
  "ISS","ICMS c/ Cód. Barras","FGTS","ICMS s/ Cód. Barras","FICHA",
  "JURIDICA","GRU","FEDTJ","TED Jur.","Depósito Bancário","PIX FGTS"
];

const cardsContainer = document.getElementById('cards');
const fileInput = document.getElementById('file');
const preview = document.getElementById('preview');
const processBtn = document.getElementById('processBtn');
const coordsTableBody = document.querySelector('#coordsTable tbody');

let selectedGuide = null;
let loadedFile = null;

// build cards
guideTypes.forEach((g, i) => {
  const card = document.createElement('button');
  card.className = 'card';
  card.type = 'button';
  card.innerHTML = `<span class="title">${g}</span>`;
  card.addEventListener('click', () => {
    document.querySelectorAll('.card').forEach(c=>c.classList.remove('selected'));
    card.classList.add('selected');
    selectedGuide = g;
  });
  cardsContainer.appendChild(card);
});

// file selected
fileInput.addEventListener('change', (e)=>{
  const f = e.target.files[0];
  if(!f) return;
  loadedFile = f;
  preview.textContent = f.name;
  processBtn.disabled = false;
});

// process button
processBtn.addEventListener('click', async ()=>{
  if(!loadedFile){
    alert('Selecione um PDF primeiro.');
    return;
  }
  processBtn.disabled = true;
  coordsTableBody.innerHTML = '';
  try{
    const arrayBuffer = await loadedFile.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({data: arrayBuffer});
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({scale: 1.0});
    const textContent = await page.getTextContent();

    // For each text item, compute approximate bounding box in PDF coordinates
    // Using transform + fontSize as approximation. These values are best-effort and work well for many PDFs.
    textContent.items.forEach(item => {
      // item.transform = [a, b, c, d, e, f] where e,f are the x,y in PDF user space.
      const tr = item.transform;
      const tx = tr[4];
      const ty = tr[5];

      // approximate font size:
      const fontSize = Math.hypot(tr[0], tr[1]);

      // width approximation: width property exists in some builds; fallback to string length * fontSize * 0.5
      const width = (item.width && item.width > 0) ? item.width * viewport.scale : (item.str.length * fontSize * 0.5);
      const height = fontSize;

      // Convert PDF coordinates (origin bottom-left) to top-left Y for display if desired:
      // PDF.js viewport has transform to convert user space to pixels. We'll use viewport to convert rect to viewport coords.
      const x = tx;
      const y = ty;

      appendRow(item.str, Math.round(x), Math.round(y), Math.round(width), Math.round(height));
    });

    alert('Extração finalizada. Verifique a tabela.');
  }catch(err){
    console.error(err);
    alert('Erro ao processar o PDF: ' + (err.message || err));
  }finally{
    processBtn.disabled = false;
  }
});

function appendRow(text, x, y, w, h){
  const tr = document.createElement('tr');
  const tEsc = escapeHtml(text);
  tr.innerHTML = `<td title="${tEsc}">${tEsc}</td><td>${x}</td><td>${y}</td><td>${w}</td><td>${h}</td>`;
  coordsTableBody.appendChild(tr);
}

function escapeHtml(s){
  if(!s) return '';
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
