'use strict';
/* Dựng biểu tượng SVG từ chuỗi viết sẵn trong mã, bằng DOM (trang cấm innerHTML). Chỉ nhận vài thẻ vẽ và thuộc tính hình. */
window.SvgIcon = text => {
  const NS='http://www.w3.org/2000/svg',root=document.createElementNS(NS,'svg');
  for(const [,tag,rest] of text.matchAll(/<(svg|path|circle|rect)\b([^>]*)>/g)){
    const n=tag==='svg'?root:root.appendChild(document.createElementNS(NS,tag));
    for(const [,k,v] of rest.matchAll(/([a-zA-Z-]+)="([^"]*)"/g))if(/^(viewBox|d|cx|cy|r|x|y|rx|width|height|fill|stroke|stroke-width)$/.test(k))n.setAttribute(k,v);
  }
  return root;
};
