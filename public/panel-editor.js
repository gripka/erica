/* ==========================================================================
   VernaPsi Panel Rich-Text Editor & Modal Layout Hardening (v1)
   Zero dependencies | CSP script-src 'self' safe | Zero inline handlers
   ========================================================================== */
(function () {
  'use strict';

  var ALLOWED_TAGS = {
    p: true,
    br: true,
    strong: true,
    em: true,
    u: true,
    ul: true,
    ol: true,
    li: true,
    h3: true,
    blockquote: true,
  };

  var TAG_ALIASES = {
    b: 'strong',
    i: 'em',
    h1: 'h3',
    h2: 'h3',
    h4: 'h3',
    h5: 'h3',
    h6: 'h3',
    div: 'p',
  };

  var DANGEROUS_TAGS = {
    script: true,
    style: true,
    iframe: true,
    svg: true,
    object: true,
    embed: true,
    noscript: true,
    template: true,
    math: true,
    head: true,
    title: true,
    textarea: true,
    xmp: true,
    applet: true,
  };

  var ALLOWLISTED_TAG_RE = /<\/?(?:p|br|strong|em|u|ul|ol|li|h3|blockquote)(?=[\s/>]|$)/i;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var instances = typeof WeakMap === 'function' ? new WeakMap() : null;
  var focusBackdropEl = null;
  var activeFocusInstance = null;

  function escapeHtmlText(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasVisibleText(str) {
    var plain = String(str || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\u00a0/g, ' ')
      .trim();
    return plain.length > 0;
  }

  function parseHtmlBody(html) {
    var parser = new DOMParser();
    var doc = parser.parseFromString('<!DOCTYPE html><body>' + String(html || '') + '</body>', 'text/html');
    return doc.body;
  }

  function styleImpliesBold(styleStr) {
    if (!styleStr) return false;
    var m = styleStr.match(/font-weight\s*:\s*([^;]+)/i);
    if (!m) return false;
    var val = m[1].trim().toLowerCase();
    if (val === 'bold' || val === 'bolder') return true;
    var num = parseInt(val, 10);
    return !isNaN(num) && num >= 600;
  }

  function styleImpliesItalic(styleStr) {
    return Boolean(styleStr && /font-style\s*:\s*italic/i.test(styleStr));
  }

  function styleImpliesUnderline(styleStr) {
    return Boolean(styleStr && /text-decoration(?:-line)?\s*:[^;]*underline/i.test(styleStr));
  }

  function buildSafeFragment(sourceNode, targetDoc, options) {
    var frag = targetDoc.createDocumentFragment();
    var preservePasteStyles = Boolean(options && options.preservePasteStyles);
    var inList = Boolean(options && options.inList);
    var inListItem = Boolean(options && options.inListItem);

    var children = sourceNode.childNodes;
    for (var i = 0; i < children.length; i += 1) {
      var node = children[i];
      if (node.nodeType === 3) {
        var text = node.nodeValue || '';
        if (text) {
          frag.appendChild(targetDoc.createTextNode(text));
        }
        continue;
      }
      if (node.nodeType !== 1) continue;

      var rawTag = (node.tagName || '').toLowerCase();
      if (DANGEROUS_TAGS[rawTag]) continue;

      if (rawTag === 'br') {
        frag.appendChild(targetDoc.createElement('br'));
        continue;
      }

      var mapped = TAG_ALIASES[rawTag] || rawTag;

      if (mapped === 'span' && preservePasteStyles) {
        var inlineStyle = node.getAttribute('style') || '';
        var innerFrag = buildSafeFragment(node, targetDoc, {
          preservePasteStyles: preservePasteStyles,
          inList: inList,
          inListItem: inListItem,
        });
        var wrapped = innerFrag;
        if (styleImpliesUnderline(inlineStyle)) {
          var uEl = targetDoc.createElement('u');
          uEl.appendChild(wrapped);
          wrapped = uEl;
        }
        if (styleImpliesItalic(inlineStyle)) {
          var emEl = targetDoc.createElement('em');
          emEl.appendChild(wrapped);
          wrapped = emEl;
        }
        if (styleImpliesBold(inlineStyle)) {
          var strongEl = targetDoc.createElement('strong');
          strongEl.appendChild(wrapped);
          wrapped = strongEl;
        }
        frag.appendChild(wrapped);
        continue;
      }

      if (!ALLOWED_TAGS[mapped]) {
        var unwrapped = buildSafeFragment(node, targetDoc, {
          preservePasteStyles: preservePasteStyles,
          inList: inList,
          inListItem: inListItem,
        });
        frag.appendChild(unwrapped);
        continue;
      }

      // Prevent stray <li> outside list or redundant <p> inside <li>
      if (mapped === 'li' && !inList) {
        var fallbackP = targetDoc.createElement('p');
        fallbackP.appendChild(
          buildSafeFragment(node, targetDoc, {
            preservePasteStyles: preservePasteStyles,
            inList: false,
            inListItem: false,
          })
        );
        frag.appendChild(fallbackP);
        continue;
      }
      if (mapped === 'p' && inListItem) {
        frag.appendChild(
          buildSafeFragment(node, targetDoc, {
            preservePasteStyles: preservePasteStyles,
            inList: inList,
            inListItem: true,
          })
        );
        continue;
      }

      var cleanEl = targetDoc.createElement(mapped);
      var childFrag = buildSafeFragment(node, targetDoc, {
        preservePasteStyles: preservePasteStyles,
        inList: mapped === 'ul' || mapped === 'ol' ? true : inList,
        inListItem: mapped === 'li' ? true : inListItem,
      });
      cleanEl.appendChild(childFrag);
      frag.appendChild(cleanEl);
    }

    return frag;
  }

  function serializeSafeNodes(sourceBody, options) {
    var sandboxDoc = document.implementation.createHTMLDocument('');
    var container = sandboxDoc.createElement('div');
    container.appendChild(buildSafeFragment(sourceBody, sandboxDoc, options));
    var html = container.innerHTML.trim();
    if (!html || !hasVisibleText(html)) return '';
    return html;
  }

  function sanitizeHtml(raw, options) {
    if (!raw) return '';
    var cleanedRaw = String(raw).replace(/\u0000/g, '').replace(/\r\n?/g, '\n');
    var body = parseHtmlBody(cleanedRaw);
    return serializeSafeNodes(body, options);
  }

  function plainTextToHtml(raw) {
    var text = String(raw || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return '';
    var parts = text.split(/\n{2,}/);
    var htmlParts = [];
    for (var i = 0; i < parts.length; i += 1) {
      var part = parts[i].trim();
      if (!part) continue;
      htmlParts.push('<p>' + escapeHtmlText(part).replace(/\n/g, '<br>') + '</p>');
    }
    return htmlParts.join('');
  }

  function renderSafeHtml(raw) {
    if (!raw) return '';
    var str = String(raw).trim();
    if (!str) return '';
    if (ALLOWLISTED_TAG_RE.test(str)) {
      return sanitizeHtml(str);
    }
    // Strip any non-allowlisted HTML/XSS before escaping legacy plain text
    var sanitizedPlain = sanitizeHtml(str);
    if (!sanitizedPlain) return '';
    if (ALLOWLISTED_TAG_RE.test(sanitizedPlain)) {
      return sanitizedPlain;
    }
    return plainTextToHtml(sanitizedPlain);
  }

  function setSafeHtml(targetEl, raw) {
    if (!targetEl) return;
    targetEl.textContent = '';
    var safeHtml = renderSafeHtml(raw);
    if (!safeHtml) return;
    var parsedBody = parseHtmlBody(safeHtml);
    var frag = buildSafeFragment(parsedBody, targetEl.ownerDocument || document, {});
    targetEl.appendChild(frag);
  }

  function extractPlainText(raw) {
    if (!raw) return '';
    var safeHtml = renderSafeHtml(raw);
    if (!safeHtml) return '';
    var body = parseHtmlBody(safeHtml);
    return (body.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function countWordsFromText(text) {
    var cleaned = String(text || '').replace(/\u00a0/g, ' ').trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).filter(Boolean).length;
  }

  function createSvgIcon(paths) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < paths.length; i += 1) {
      var item = paths[i];
      var node = document.createElementNS(SVG_NS, item.tag);
      var keys = Object.keys(item.attrs);
      for (var k = 0; k < keys.length; k += 1) {
        node.setAttribute(keys[k], item.attrs[keys[k]]);
      }
      svg.appendChild(node);
    }
    return svg;
  }

  var ICONS = {
    bold: [
      { tag: 'path', attrs: { d: 'M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z' } },
      { tag: 'path', attrs: { d: 'M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z' } },
    ],
    italic: [
      { tag: 'line', attrs: { x1: '19', y1: '4', x2: '10', y2: '4' } },
      { tag: 'line', attrs: { x1: '14', y1: '20', x2: '5', y2: '20' } },
      { tag: 'line', attrs: { x1: '15', y1: '4', x2: '9', y2: '20' } },
    ],
    underline: [
      { tag: 'path', attrs: { d: 'M6 4v6a6 6 0 0 0 12 0V4' } },
      { tag: 'line', attrs: { x1: '4', y1: '20', x2: '20', y2: '20' } },
    ],
    heading: [
      { tag: 'path', attrs: { d: 'M4 5v14' } },
      { tag: 'path', attrs: { d: 'M14 5v14' } },
      { tag: 'path', attrs: { d: 'M4 12h10' } },
      { tag: 'path', attrs: { d: 'M18 11c1.2-1 2.8-.6 2.8.8 0 1-1.3 1.5-2 1.7 1 .2 2.2.8 2.2 2 0 1.4-1.6 2-3 1.1' } },
    ],
    ul: [
      { tag: 'line', attrs: { x1: '9', y1: '6', x2: '20', y2: '6' } },
      { tag: 'line', attrs: { x1: '9', y1: '12', x2: '20', y2: '12' } },
      { tag: 'line', attrs: { x1: '9', y1: '18', x2: '20', y2: '18' } },
      { tag: 'circle', attrs: { cx: '4.5', cy: '6', r: '1.2', fill: 'currentColor', stroke: 'none' } },
      { tag: 'circle', attrs: { cx: '4.5', cy: '12', r: '1.2', fill: 'currentColor', stroke: 'none' } },
      { tag: 'circle', attrs: { cx: '4.5', cy: '18', r: '1.2', fill: 'currentColor', stroke: 'none' } },
    ],
    ol: [
      { tag: 'line', attrs: { x1: '10', y1: '6', x2: '20', y2: '6' } },
      { tag: 'line', attrs: { x1: '10', y1: '12', x2: '20', y2: '12' } },
      { tag: 'line', attrs: { x1: '10', y1: '18', x2: '20', y2: '18' } },
      { tag: 'path', attrs: { d: 'M4 6h1v4' } },
      { tag: 'path', attrs: { d: 'M4 10h2' } },
      { tag: 'path', attrs: { d: 'M6 18H4c0-1 2-2 2-3s-1-1.5-2-1' } },
    ],
    quote: [
      { tag: 'path', attrs: { d: 'M9 7H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3v2a3 3 0 0 1-3 3' } },
      { tag: 'path', attrs: { d: 'M20 7h-4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3v2a3 3 0 0 1-3 3' } },
    ],
    clear: [
      { tag: 'path', attrs: { d: 'M7 4h11' } },
      { tag: 'path', attrs: { d: 'M12.5 4L9.5 16' } },
      { tag: 'line', attrs: { x1: '4', y1: '4', x2: '20', y2: '20' } },
    ],
    expand: [
      { tag: 'polyline', attrs: { points: '15 3 21 3 21 9' } },
      { tag: 'polyline', attrs: { points: '9 21 3 21 3 15' } },
      { tag: 'line', attrs: { x1: '21', y1: '3', x2: '14', y2: '10' } },
      { tag: 'line', attrs: { x1: '3', y1: '21', x2: '10', y2: '14' } },
    ],
    collapse: [
      { tag: 'polyline', attrs: { points: '4 14 10 14 10 20' } },
      { tag: 'polyline', attrs: { points: '20 10 14 10 14 4' } },
      { tag: 'line', attrs: { x1: '14', y1: '10', x2: '21', y2: '3' } },
      { tag: 'line', attrs: { x1: '3', y1: '21', x2: '10', y2: '14' } },
    ],
  };

  function ensureFocusBackdrop() {
    if (focusBackdropEl) return focusBackdropEl;
    focusBackdropEl = document.createElement('div');
    focusBackdropEl.className = 've-focus-backdrop';
    focusBackdropEl.setAttribute('aria-hidden', 'true');
    focusBackdropEl.addEventListener('click', function () {
      if (activeFocusInstance) {
        activeFocusInstance.setFocusMode(false);
      }
    });
    document.body.appendChild(focusBackdropEl);
    return focusBackdropEl;
  }

  document.addEventListener(
    'keydown',
    function (e) {
      if (e.key === 'Escape' && activeFocusInstance) {
        e.preventDefault();
        e.stopPropagation();
        activeFocusInstance.setFocusMode(false);
      }
    },
    true
  );

  function findAncestorTag(node, rootEl, tagName) {
    var upper = tagName.toUpperCase();
    var cur = node && node.nodeType === 3 ? node.parentNode : node;
    while (cur && cur !== rootEl && cur !== document.body) {
      if (cur.nodeType === 1 && cur.tagName === upper) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  function insertFragmentAtSelection(editorEl, fragment) {
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorEl.contains(sel.anchorNode)) {
      editorEl.focus();
      var endRange = document.createRange();
      endRange.selectNodeContents(editorEl);
      endRange.collapse(false);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(endRange);
      }
    }
    sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      editorEl.appendChild(fragment);
      return;
    }
    var range = sel.getRangeAt(0);
    if (!editorEl.contains(range.commonAncestorContainer)) {
      range = document.createRange();
      range.selectNodeContents(editorEl);
      range.collapse(false);
    }
    range.deleteContents();
    var lastNode = fragment.lastChild;
    range.insertNode(fragment);
    if (lastNode) {
      var afterRange = document.createRange();
      afterRange.setStartAfter(lastNode);
      afterRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(afterRange);
    }
  }

  function attach(textarea, options) {
    if (!textarea || textarea.tagName !== 'TEXTAREA') return null;
    if (instances && instances.has(textarea)) {
      return instances.get(textarea);
    }

    var opts = options || {};
    var variant = opts.variant || 'clinical';
    var focusTitle = opts.focusTitle || '';
    if (!focusTitle && textarea.id) {
      var lbl = document.querySelector('label[for="' + textarea.id + '"]');
      if (lbl) focusTitle = (lbl.textContent || '').replace(/\s*\*\s*$/, '').trim();
    }
    if (!focusTitle) focusTitle = 'Editor clínico';

    var root = document.createElement('div');
    root.className = 've-root ve-variant-' + variant;
    root.setAttribute('lang', 'pt-BR');

    // Focus mode header bar (visible only when expanded)
    var focusHeader = document.createElement('div');
    focusHeader.className = 've-focus-title';
    var focusTitleSpan = document.createElement('span');
    focusTitleSpan.className = 've-focus-title-text';
    focusTitleSpan.textContent = focusTitle;
    var focusCloseBtn = document.createElement('button');
    focusCloseBtn.type = 'button';
    focusCloseBtn.className = 've-focus-close-btn';
    focusCloseBtn.textContent = 'Concluir foco (Esc)';
    focusHeader.appendChild(focusTitleSpan);
    focusHeader.appendChild(focusCloseBtn);
    root.appendChild(focusHeader);

    // Toolbar
    var toolbar = document.createElement('div');
    toolbar.className = 've-toolbar';
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', 'Formatação do texto');

    var buttons = {};
    function makeBtn(key, title, iconKey, extraClass, labelText) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 've-btn' + (extraClass ? ' ' + extraClass : '');
      btn.title = title;
      btn.setAttribute('aria-label', title);
      btn.setAttribute('aria-pressed', 'false');
      btn.appendChild(createSvgIcon(ICONS[iconKey]));
      if (labelText) {
        var span = document.createElement('span');
        span.className = 've-btn-label';
        span.textContent = labelText;
        btn.appendChild(span);
      }
      // Prevent mousedown from stealing focus/selection from editor
      btn.addEventListener('mousedown', function (e) {
        e.preventDefault();
      });
      buttons[key] = btn;
      return btn;
    }

    var grpInline = document.createElement('div');
    grpInline.className = 've-toolbar-group';
    grpInline.appendChild(makeBtn('bold', 'Negrito (Ctrl+B)', 'bold'));
    grpInline.appendChild(makeBtn('italic', 'Itálico (Ctrl+I)', 'italic'));
    grpInline.appendChild(makeBtn('underline', 'Sublinhado (Ctrl+U)', 'underline'));

    var sep1 = document.createElement('span');
    sep1.className = 've-toolbar-sep';
    sep1.setAttribute('aria-hidden', 'true');

    var grpBlock = document.createElement('div');
    grpBlock.className = 've-toolbar-group';
    grpBlock.appendChild(makeBtn('h3', 'Subtítulo', 'heading'));
    grpBlock.appendChild(makeBtn('ul', 'Lista com marcadores', 'ul'));
    grpBlock.appendChild(makeBtn('ol', 'Lista numerada', 'ol'));
    grpBlock.appendChild(makeBtn('blockquote', 'Citação', 'quote'));

    var sep2 = document.createElement('span');
    sep2.className = 've-toolbar-sep';
    sep2.setAttribute('aria-hidden', 'true');

    var grpUtils = document.createElement('div');
    grpUtils.className = 've-toolbar-group';
    grpUtils.appendChild(makeBtn('clear', 'Limpar formatação', 'clear'));

    var spacer = document.createElement('span');
    spacer.className = 've-toolbar-spacer';

    var focusBtn = makeBtn('focus', 'Ampliar editor (Modo foco)', 'expand', 've-btn-focus', 'Modo foco');

    toolbar.appendChild(grpInline);
    toolbar.appendChild(sep1);
    toolbar.appendChild(grpBlock);
    toolbar.appendChild(sep2);
    toolbar.appendChild(grpUtils);
    toolbar.appendChild(spacer);
    toolbar.appendChild(focusBtn);
    root.appendChild(toolbar);

    // Editable area
    var editable = document.createElement('div');
    editable.className = 've-content' + (textarea.classList.contains('privacy-blur') ? ' privacy-blur' : '');
    editable.setAttribute('contenteditable', 'true');
    editable.setAttribute('role', 'textbox');
    editable.setAttribute('aria-multiline', 'true');
    editable.setAttribute('lang', 'pt-BR');
    editable.setAttribute('spellcheck', 'true');
    editable.setAttribute('data-placeholder', textarea.getAttribute('placeholder') || '');
    if (textarea.id) {
      editable.setAttribute('data-ve-for', textarea.id);
      var linkedLabel = document.querySelector('label[for="' + textarea.id + '"]');
      if (linkedLabel) {
        if (!linkedLabel.id) linkedLabel.id = textarea.id + '-label';
        editable.setAttribute('aria-labelledby', linkedLabel.id);
        linkedLabel.addEventListener('click', function (e) {
          e.preventDefault();
          editable.focus();
        });
      }
    }
    root.appendChild(editable);

    // Footer with subtle word counter
    var footer = document.createElement('div');
    footer.className = 've-footer';
    var wordCountEl = document.createElement('span');
    wordCountEl.className = 've-word-count';
    wordCountEl.textContent = '0 palavras';
    var hintEl = document.createElement('span');
    hintEl.className = 've-hint';
    hintEl.textContent = 'Ctrl+B negrito · Ctrl+I itálico · Ctrl+U sublinhado';
    footer.appendChild(wordCountEl);
    footer.appendChild(hintEl);
    root.appendChild(footer);

    // Insert wrapper right after source textarea and hide source textarea cleanly
    textarea.classList.add('ve-source-textarea');
    textarea.setAttribute('tabindex', '-1');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.parentNode.insertBefore(root, textarea.nextSibling);

    var isFocusMode = false;
    var placeholderAnchor = null;

    function updateWordCountAndEmpty() {
      var plain = (editable.textContent || '').replace(/\u00a0/g, ' ').trim();
      var isEmpty = plain.length === 0;
      editable.classList.toggle('is-empty', isEmpty);
      var count = countWordsFromText(plain);
      wordCountEl.textContent = count === 1 ? '1 palavra' : count + ' palavras';
    }

    function syncToTextarea() {
      var safeHtml = serializeSafeNodes(editable, {});
      textarea.value = safeHtml;
      updateWordCountAndEmpty();
    }

    function updateToolbarState() {
      var sel = window.getSelection();
      var inEditor = Boolean(sel && sel.rangeCount > 0 && editable.contains(sel.anchorNode));
      var boldActive = false;
      var italicActive = false;
      var underlineActive = false;
      var h3Active = false;
      var ulActive = false;
      var olActive = false;
      var quoteActive = false;

      if (inEditor) {
        try {
          boldActive = document.queryCommandState('bold');
          italicActive = document.queryCommandState('italic');
          underlineActive = document.queryCommandState('underline');
          ulActive = document.queryCommandState('insertUnorderedList');
          olActive = document.queryCommandState('insertOrderedList');
        } catch (_err) {
          // Ignore browser command state errors
        }
        var anchor = sel.anchorNode;
        h3Active = Boolean(findAncestorTag(anchor, editable, 'H3'));
        quoteActive = Boolean(findAncestorTag(anchor, editable, 'BLOCKQUOTE'));
        if (!ulActive) ulActive = Boolean(findAncestorTag(anchor, editable, 'UL'));
        if (!olActive) olActive = Boolean(findAncestorTag(anchor, editable, 'OL'));
      }

      var states = {
        bold: boldActive,
        italic: italicActive,
        underline: underlineActive,
        h3: h3Active,
        ul: ulActive,
        ol: olActive,
        blockquote: quoteActive,
        focus: isFocusMode,
      };
      var keys = Object.keys(states);
      for (var i = 0; i < keys.length; i += 1) {
        var key = keys[i];
        var btn = buttons[key];
        if (!btn) continue;
        btn.classList.toggle('is-active', states[key]);
        btn.setAttribute('aria-pressed', states[key] ? 'true' : 'false');
      }
    }

    function execBlockToggle(tagName) {
      editable.focus();
      var sel = window.getSelection();
      var inside = sel && sel.anchorNode ? findAncestorTag(sel.anchorNode, editable, tagName) : null;
      try {
        document.execCommand('formatBlock', false, inside ? 'P' : tagName.toUpperCase());
      } catch (_err) {
        try {
          document.execCommand('formatBlock', false, inside ? '<p>' : '<' + tagName.toLowerCase() + '>');
        } catch (_err2) {
          // Fallback ignored
        }
      }
      syncToTextarea();
      updateToolbarState();
    }

    function runCommand(cmd) {
      editable.focus();
      if (cmd === 'bold' || cmd === 'italic' || cmd === 'underline') {
        try {
          document.execCommand(cmd, false, null);
        } catch (_err) {}
      } else if (cmd === 'ul') {
        try {
          document.execCommand('insertUnorderedList', false, null);
        } catch (_err) {}
      } else if (cmd === 'ol') {
        try {
          document.execCommand('insertOrderedList', false, null);
        } catch (_err) {}
      } else if (cmd === 'h3') {
        execBlockToggle('H3');
        return;
      } else if (cmd === 'blockquote') {
        execBlockToggle('BLOCKQUOTE');
        return;
      } else if (cmd === 'clear') {
        try {
          document.execCommand('removeFormat', false, null);
          document.execCommand('formatBlock', false, 'P');
        } catch (_err) {}
        var sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && editable.contains(sel.anchorNode)) {
          var q = findAncestorTag(sel.anchorNode, editable, 'BLOCKQUOTE');
          if (q) {
            var p = document.createElement('p');
            while (q.firstChild) p.appendChild(q.firstChild);
            q.parentNode.replaceChild(p, q);
          }
        }
      }
      syncToTextarea();
      updateToolbarState();
    }

    buttons.bold.addEventListener('click', function () { runCommand('bold'); });
    buttons.italic.addEventListener('click', function () { runCommand('italic'); });
    buttons.underline.addEventListener('click', function () { runCommand('underline'); });
    buttons.h3.addEventListener('click', function () { runCommand('h3'); });
    buttons.ul.addEventListener('click', function () { runCommand('ul'); });
    buttons.ol.addEventListener('click', function () { runCommand('ol'); });
    buttons.blockquote.addEventListener('click', function () { runCommand('blockquote'); });
    buttons.clear.addEventListener('click', function () { runCommand('clear'); });

    function setFocusMode(enable) {
      var next = Boolean(enable);
      if (next === isFocusMode) return;
      var backdrop = ensureFocusBackdrop();
      if (next) {
        if (activeFocusInstance && activeFocusInstance !== api) {
          activeFocusInstance.setFocusMode(false);
        }
        placeholderAnchor = document.createComment('ve-focus-anchor');
        root.parentNode.insertBefore(placeholderAnchor, root);
        document.body.appendChild(root);
        isFocusMode = true;
        activeFocusInstance = api;
        backdrop.classList.add('is-open');
        root.classList.add('is-focus-mode');
        focusBtn.textContent = '';
        focusBtn.appendChild(createSvgIcon(ICONS.collapse));
        var lblCollapse = document.createElement('span');
        lblCollapse.className = 've-btn-label';
        lblCollapse.textContent = 'Reduzir';
        focusBtn.appendChild(lblCollapse);
        focusBtn.title = 'Sair do modo foco (Esc)';
        focusBtn.setAttribute('aria-label', 'Sair do modo foco (Esc)');
        editable.focus();
      } else {
        isFocusMode = false;
        if (activeFocusInstance === api) activeFocusInstance = null;
        backdrop.classList.remove('is-open');
        root.classList.remove('is-focus-mode');
        if (placeholderAnchor && placeholderAnchor.parentNode) {
          placeholderAnchor.parentNode.insertBefore(root, placeholderAnchor);
          placeholderAnchor.parentNode.removeChild(placeholderAnchor);
          placeholderAnchor = null;
        }
        focusBtn.textContent = '';
        focusBtn.appendChild(createSvgIcon(ICONS.expand));
        var lblExpand = document.createElement('span');
        lblExpand.className = 've-btn-label';
        lblExpand.textContent = 'Modo foco';
        focusBtn.appendChild(lblExpand);
        focusBtn.title = 'Ampliar editor (Modo foco)';
        focusBtn.setAttribute('aria-label', 'Ampliar editor (Modo foco)');
        syncToTextarea();
        editable.focus();
      }
      updateToolbarState();
    }

    focusBtn.addEventListener('click', function () { setFocusMode(!isFocusMode); });
    focusCloseBtn.addEventListener('click', function () { setFocusMode(false); });

    // Clean paste (Word, Google Docs, WhatsApp, web)
    editable.addEventListener('paste', function (e) {
      e.preventDefault();
      var cb = e.clipboardData || window.clipboardData;
      if (!cb) return;
      var pastedHtml = cb.getData('text/html');
      var pastedText = cb.getData('text/plain');
      var safeHtml = '';

      if (pastedHtml && pastedHtml.trim()) {
        safeHtml = sanitizeHtml(pastedHtml, { preservePasteStyles: true });
      }
      if (!safeHtml && pastedText) {
        safeHtml = plainTextToHtml(pastedText);
      }
      if (!safeHtml) return;

      var parsedBody = parseHtmlBody(safeHtml);
      var frag = buildSafeFragment(parsedBody, document, {});
      insertFragmentAtSelection(editable, frag);
      syncToTextarea();
      updateToolbarState();
    });

    editable.addEventListener('keydown', function (e) {
      var mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      var k = (e.key || '').toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        runCommand('bold');
      } else if (k === 'i') {
        e.preventDefault();
        runCommand('italic');
      } else if (k === 'u') {
        e.preventDefault();
        runCommand('underline');
      }
    });

    editable.addEventListener('input', function () {
      syncToTextarea();
      updateToolbarState();
    });

    editable.addEventListener('keyup', updateToolbarState);
    editable.addEventListener('mouseup', updateToolbarState);
    editable.addEventListener('focus', updateToolbarState);
    editable.addEventListener('blur', function () {
      syncToTextarea();
    });

    document.addEventListener('selectionchange', function () {
      if (document.activeElement === editable) {
        updateToolbarState();
      }
    });

    var api = {
      root: root,
      editable: editable,
      textarea: textarea,
      setValue: function (rawValue) {
        setSafeHtml(editable, rawValue || '');
        syncToTextarea();
        updateToolbarState();
      },
      getValue: function () {
        syncToTextarea();
        return textarea.value;
      },
      insertText: function (text) {
        if (!text) return;
        editable.focus();
        var frag = document.createDocumentFragment();
        var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
        for (var i = 0; i < lines.length; i += 1) {
          if (i > 0) frag.appendChild(document.createElement('br'));
          frag.appendChild(document.createTextNode(lines[i]));
        }
        insertFragmentAtSelection(editable, frag);
        syncToTextarea();
        updateToolbarState();
      },
      focus: function () {
        editable.focus();
      },
      setFocusMode: setFocusMode,
      isEmpty: function () {
        return !hasVisibleText(editable.innerHTML);
      },
    };

    // Hydrate initial value from textarea if any
    if (textarea.value) {
      api.setValue(textarea.value);
    } else {
      updateWordCountAndEmpty();
    }

    if (instances) {
      instances.set(textarea, api);
    }
    return api;
  }

  function getInstance(textarea) {
    if (!textarea || !instances) return null;
    return instances.get(textarea) || null;
  }

  function setValue(textarea, rawValue) {
    var inst = getInstance(textarea);
    if (inst) {
      inst.setValue(rawValue);
    } else if (textarea) {
      textarea.value = rawValue || '';
    }
  }

  function getValue(textarea) {
    var inst = getInstance(textarea);
    if (inst) {
      return inst.getValue();
    }
    return textarea ? (textarea.value || '').trim() : '';
  }

  function insertText(textarea, text) {
    var inst = getInstance(textarea);
    if (inst) {
      inst.insertText(text);
      return true;
    }
    return false;
  }

  function focus(textarea) {
    var inst = getInstance(textarea);
    if (inst) {
      inst.focus();
    } else if (textarea && typeof textarea.focus === 'function') {
      textarea.focus();
    }
  }

  /**
   * Hardens every .modal-card inside .modal-backdrop with sticky header,
   * sticky footer (.modal-actions), and isolated internal scroll container (.vm-modal-body).
   * Moves existing nodes in place so all DOM IDs and event listeners stay intact.
   */
  function structureModals() {
    var cards = document.querySelectorAll('.modal-backdrop > .modal-card');
    for (var i = 0; i < cards.length; i += 1) {
      var card = cards[i];
      if (card.classList.contains('vm-modal-structured')) continue;

      var directChildren = Array.prototype.slice.call(card.children);
      if (directChildren.length < 2) continue;

      var header = directChildren[0].classList.contains('section-header') ? directChildren[0] : null;
      if (!header) continue;

      var remaining = directChildren.slice(1);
      // Case A: modal body is a single <form> directly after .section-header
      if (remaining.length === 1 && remaining[0].tagName === 'FORM') {
        var form = remaining[0];
        var formChildren = Array.prototype.slice.call(form.children);
        var formFooter =
          formChildren.length > 0 && formChildren[formChildren.length - 1].classList.contains('modal-actions')
            ? formChildren[formChildren.length - 1]
            : null;
        var formBodyNodes = formFooter ? formChildren.slice(0, -1) : formChildren;
        var formBody = document.createElement('div');
        formBody.className = 'vm-modal-body';
        for (var j = 0; j < formBodyNodes.length; j += 1) {
          formBody.appendChild(formBodyNodes[j]);
        }
        form.classList.add('vm-modal-form');
        if (formFooter) {
          form.insertBefore(formBody, formFooter);
        } else {
          form.appendChild(formBody);
        }
        card.classList.add('vm-modal-structured');
        continue;
      }

      // Case B: direct children between header and optional trailing .modal-actions
      var footer =
        remaining.length > 0 && remaining[remaining.length - 1].classList.contains('modal-actions')
          ? remaining[remaining.length - 1]
          : null;
      var bodyNodes = footer ? remaining.slice(0, -1) : remaining;
      if (bodyNodes.length === 0) continue;

      var bodyWrap = document.createElement('div');
      bodyWrap.className = 'vm-modal-body';
      for (var k = 0; k < bodyNodes.length; k += 1) {
        bodyWrap.appendChild(bodyNodes[k]);
      }
      if (footer) {
        card.insertBefore(bodyWrap, footer);
      } else {
        card.appendChild(bodyWrap);
      }
      card.classList.add('vm-modal-structured');
    }
  }

  function initPanelEditors() {
    structureModals();

    var targets = [
      { id: 'rec-anamnesis', variant: 'clinical', focusTitle: 'Anamnese e queixa inicial' },
      { id: 'rec-history', variant: 'compact', focusTitle: 'Histórico clínico relevante' },
      { id: 'rec-evo-content', variant: 'clinical', focusTitle: 'Registro da evolução clínica' },
      { id: 'myday-evo-content', variant: 'compact', focusTitle: 'Evolução clínica da sessão' },
      { id: 'pdoc-content', variant: 'document', focusTitle: 'Documento psicológico (CFP 06/2019)' },
      { id: 'dtpl-body', variant: 'document', focusTitle: 'Modelo de documento psicológico' },
    ];

    for (var i = 0; i < targets.length; i += 1) {
      var spec = targets[i];
      var ta = document.getElementById(spec.id);
      if (ta) {
        attach(ta, { variant: spec.variant, focusTitle: spec.focusTitle });
      }
    }
  }

  if (document.body) {
    initPanelEditors();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPanelEditors);
  }

  window.VernaEditor = {
    attach: attach,
    getInstance: getInstance,
    setValue: setValue,
    getValue: getValue,
    insertText: insertText,
    focus: focus,
    sanitizeHtml: sanitizeHtml,
    renderSafeHtml: renderSafeHtml,
    setSafeHtml: setSafeHtml,
    extractPlainText: extractPlainText,
    structureModals: structureModals,
  };
})();
