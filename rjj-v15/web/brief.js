/* RJJ project documents. The preview and personal details stay in this tab. */
(() => {
  'use strict';
  const W = 612, H = 792, margin = 42, usable = W - 2 * margin, scale = 3;
  const ink = '#20221e', muted = '#565952', gold = '#805f35', brass = '#ceb282';
  const sans = 'Jost, Arial, sans-serif', serif = 'Playfair, Georgia, serif';
  const phone = '(781) 769-0504', mail = 'info@rjjgranite.com';

  // US Letter at 216 dpi. One reusable bitmap keeps memory bounded on phones.
  // A selectable text layer preserves the spelling of each line, including accents.
  function makePDF() {
    const chunks = [], offsets = [0], kids = [], encode = new TextEncoder();
    let length = 0;
    function write(part) {
      const bytes = typeof part === 'string' ? encode.encode(part) : part;
      chunks.push(bytes);
      length += bytes.byteLength;
    }
    function begin(id) {
      offsets[id] = length;
      write(id + ' 0 obj\n');
    }
    function stream(id, dictionary, bytes) {
      begin(id);
      write('<< ' + dictionary + ' /Length ' + bytes.byteLength + ' >>\nstream\n');
      write(bytes);
      write('\nendstream\nendobj\n');
    }
    const hexText = str => 'FEFF' + str.split('').map(c => c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
    function searchableLine({str,x,y,size,width}) {
      const plain = str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^ -~]/g,'-');
      const token = plain.replace(/[()\\]/g, '\\$&');
      const stretch = (width / (Math.max(1, plain.length) * .6 * size) * 100).toFixed(2);
      return '/Span << /ActualText <' + hexText(str) + '> >> BDC\nBT /F1 ' + size +
        ' Tf 3 Tr ' + stretch + ' Tz 1 0 0 1 ' + x.toFixed(2) + ' ' + (H-y).toFixed(2) +
        ' Tm (' + token + ') Tj ET\nEMC\n';
    }
    write('%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n');
    begin(1); write('<< /Type /Catalog /Pages 2 0 R /Lang (en-US) >>\nendobj\n');
    begin(3); write('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n');
    function link(id, rect, uri) {
      begin(id);
      write('<< /Type /Annot /Subtype /Link /Rect [' + rect.join(' ') +
        '] /Border [0 0 0] /A << /S /URI /URI (' + uri + ') >> >>\nendobj\n');
    }
    link(4,[margin,20,margin+79,39],'tel:+17817690504');
    link(5,[margin+87,20,margin+202,39],'mailto:'+mail);
    return {
      async page(canvas, lines) {
        const jpeg = await new Promise((resolve,reject) => canvas.toBlob(blob =>
          blob ? resolve(blob) : reject(new Error('Could not encode the PDF page.')), 'image/jpeg', .94));
        const id = 6 + kids.length * 3;
        kids.push(id + ' 0 R');
        begin(id);
        write('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H +
          '] /Resources << /Font << /F1 3 0 R >> /XObject << /Photo ' + (id+1) +
          ' 0 R >> >> /Contents ' + (id+2) + ' 0 R /Annots [4 0 R 5 0 R] >>\nendobj\n');
        stream(id+1, '/Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' +
          canvas.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',
          new Uint8Array(await jpeg.arrayBuffer()));
        stream(id+2,'',encode.encode('q ' + W + ' 0 0 ' + H + ' 0 0 cm /Photo Do Q\n' +
          lines.map(searchableLine).join('')));
      },
      finish() {
        begin(2);
        write('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>\nendobj\n');
        const xref = length;
        write('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
        for (const n of offsets.slice(1)) write(String(n).padStart(10,'0') + ' 00000 n \n');
        write('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
        return new Blob(chunks, {type:'application/pdf'});
      }
    };
  }

  function fields(text) {
    const lines = text.replace(/\r\n?/g, '\n').trim().split('\n');
    if (/^RJJ .*?(?:BRIEF|WORKSHEET|ESTIMATE)$/i.test(lines[0])) lines.shift();
    // Only collapse a known boilerplate closing line, never the customer's notes.
    if (/^(RJJ will confirm the slab, layout and installation details\.|RJJ will confirm measurements and final pricing\.|Please contact me to discuss material availability, measurements, and a custom estimate\. This is a preliminary request, not a confirmed quote\.)$/.test(lines[lines.length-1])) lines.pop();
    const rows = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      const parts = line.match(/^([^:]{1,46}):\s*(.*)$/);
      const prev = rows[rows.length-1];
      if (prev && (!parts || (prev.key === 'Notes' && !/^Name:/.test(line)))) {
        prev.value += '\n' + line;
      } else {
        rows.push(parts ? {key:parts[1],value:parts[2]} : {key:'Details',value:line});
      }
    }
    return rows;
  }

  async function render({title='Project brief', text, canvas:photo}) {
    if (!text || !text.trim()) throw new Error('Add project details before downloading.');
    // Use the same local typefaces as the website, with system fallback when offline.
    if (document.fonts) await Promise.allSettled(['12px Jost','32px Playfair','italic 32px Playfair']
      .map(font => document.fonts.load(font)));
    const sheet = document.createElement('canvas');
    sheet.width = W * scale; sheet.height = H * scale;
    try {
      const c = sheet.getContext('2d', {alpha:false});
      if (!c) throw new Error('The device could not create a PDF page.');
      c.scale(scale,scale);
      const pdf = makePDF();
      const estimate = /estimate|worksheet|budget/i.test(title) || /^RJJ .*ESTIMATE/.test(text);
      const rows = fields(text);
      const range = estimate && rows.find(row => /^illustrative range$/i.test(row.key));
      if (range) rows.splice(rows.indexOf(range),1);
      const day = new Intl.DateTimeFormat('en-US',{month:'long', day:'numeric', year:'numeric',timeZone:'America/New_York'}).format(new Date());
      let lines = [], pageNo = 0, y;
      const font = (size,face=sans) => {c.font = (face==='italic'?'italic ':'') + size + 'px ' + (face==='italic'?serif:face)};
      const measure = str => c.measureText(str).width;
      function draw(str,x,baseline,size,colour=ink,face=sans,max=usable,right=false) {
        if (!str) return 0;
        font(size,face);
        const width = Math.min(max,measure(str));
        if (right) x -= width;
        c.fillStyle = colour;
        c.fillText(str,x,baseline,max);
        lines.push({str,x,y:baseline,size,width});
        return width;
      }
      function rect(x,top,width,height,colour) {
        c.fillStyle = colour;
        c.fillRect(x,top,width,height);
      }
      function wrap(value,limit,size) {
        font(size);
        const result = [];
        for (const para of value.split('\n')) {
          let line = '';
          for (const word of para.trim().split(/\s+/)) {
            if (line && measure(line+' '+word)>limit) { result.push(line); line=''; }
            if (measure(word) <= limit) { line += (line?' ':'')+word; continue; }
            for (const letter of word) {
              if (line && measure(line+letter)>limit) { result.push(line); line=''; }
              line += letter;
            }
          }
          if (line) result.push(line);
        }
        return result.length ? result : [''];
      }
      function header() {
        lines = [];pageNo++;
        rect(0,0,W,H,'#fcfbf8');
        rect(0,0,W,69,ink);
        const mark = draw('RJJ',margin,46,30,'#fff');
        draw('.',margin+mark,46,30,brass);
        rect(margin+mark+19,22,.65,24,'#9c8c74');
        draw('M A R B L E   &',margin+mark+32,32,8.6,'#fff');
        draw('G R A N I T E',margin+mark+32,45,8.6,'#fff');
        draw('NORWOOD, MASSACHUSETTS',W-margin,31,9,brass,sans,200,true);
        draw(day,W-margin,47,11.2,'#fff',sans,200,true);
        const words = title.trim().replace(/[.]$/,'').split(/\s+/), end = words.pop();
        const start = words.join(' ');
        const size = pageNo===1?32:23;
        const base = pageNo===1?118:108;
        const width = draw(start,margin,base,size,ink,serif,310);
        draw(end,margin+width+(start?7:0),base,size,gold,'italic',usable-width-8);
        y=base+23;
      }
      async function finishPage() {
        rect(margin,700,usable,.7,'#b5a17d');
        if (estimate) {
          draw(range && pageNo===1 ? 'Bring your measurements to RJJ for a confirmed quote.' : 'Example rates, not RJJ pricing.',margin,718,11.5,ink);
          draw('RJJ will confirm measurements, availability and pricing. Taxes, removal and unlisted work are excluded.',margin,734,10.1,muted);
        } else {
          draw('RJJ will confirm the slab, measurements, finish and installation details before quoting.',margin,718,10.6,ink);
          draw('Share this brief with RJJ to request a consultation. Appointments require confirmation.',margin,734,10.1,muted);
        }
        draw(phone,margin,766,10.8);
        rect(margin+81,757,.65,10,'#b5a17d');
        draw(mail,margin+92,766,10.8);
        draw('275 Lenox Street, Norwood, MA 02062',margin+229,766,10,muted);
        draw('Page '+pageNo,W-margin,766,10,gold,sans,48,true);
        await pdf.page(sheet,lines);
      }

      header();
      if (range) {
        rect(margin,y,usable,53,'#efe9dd');
        rect(margin,y,2.3,53,brass);
        draw('ILLUSTRATIVE RANGE',margin+15,y+21,9.4,gold);
        draw('Example rates, not RJJ pricing.',margin+15,y+38,10.8);
        draw(range.value,W-margin-15,y+35,23,ink,serif,268,true);
        y+=66;
      }
      const showPhoto = photo?.width>0 && photo?.height>0;
      const rowHeight = Math.max(23,Math.min(35, Math.floor((680-y-(showPhoto?215:0))/Math.max(1,rows.length))));
      if (showPhoto) {
        const height = Math.min(257, Math.max(160, 657 - y - rows.length * rowHeight));
        const fit = Math.min(usable / photo.width, height / photo.height);
        const w = photo.width * fit, h = photo.height * fit;
        // Keep the complete project photo, including the outer edge, in the frame.
        rect(margin,y,usable,h,'#eae7df');
        c.drawImage(photo,(W-w)/2,y,w,h);
        y+=h;
        draw('Material preview',margin,y+13,9.4,gold);
        draw('Actual slab color and veining will vary.',W-margin,y+13,9.4,muted,sans,300,true);
        y+=26;
      }
      const baseY=131, bottom=685, leading=15;
      for (const [index, row] of rows.entries()) {
        // Keep the customer's contact details together whenever possible.
        if (row.key==='Name' && rows[index+1]?.key==='Email') {
          const blockHeight = rows.slice(index,index+3).reduce((sum,item) =>
            sum+rowHeight+(wrap(item.value,usable-163,11.7).length-1)*leading,0);
          if (y+blockHeight>bottom && y>baseY && blockHeight<=bottom-baseY) {
            await finishPage(); header();
          }
        }
        const values = wrap(row.value,usable-163,11.7);
        const height = rowHeight+(values.length-1)*leading;
        if (y+Math.min(height,bottom-baseY)>bottom && y>baseY) { await finishPage();header(); }
        let start=0;
        while (start<values.length) {
          const n=Math.min(values.length-start,1+Math.floor((bottom-y-rowHeight)/leading));
          if (n<=0) { await finishPage();header();continue; }
          const baseline=y+rowHeight/2+4;
          rect(margin,y,usable,.5,'#d5d2c9');
          draw(row.key+(start?' (continued)':''),margin,baseline,10.6,muted,sans,145);
          for (let i=0;i<n;i++) draw(values[start+i],margin+163,baseline+leading*i,11.7,ink);
          start+=n;
          y+=rowHeight+(n-1)*leading;
          if (start<values.length) { await finishPage(); header(); }
        }
      }
      rect(margin,y,usable,.5,'#d5d2c9');
      await finishPage();
      return pdf.finish();
    } finally {sheet.width=sheet.height=1;}
  }

  let busy = false;
  window.RJJpdf = async options => {
    if (busy) throw new Error('A PDF is already being prepared.');
    busy=true;
    try {
      const blob=await render(options);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=(options.filename||'RJJ-project').replace(/\.(pdf|txt)$/i,'')+'.pdf';
      document.body.append(link);
      try { link.click(); }
      finally { link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000); }
      return blob;
    } finally { busy=false; }
  };
})();
