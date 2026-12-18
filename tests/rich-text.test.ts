import { describe, expect, it } from 'vitest';
import {
  extractPlainClinicalText,
  renderSafeClinicalHtml,
  sanitizeClinicalHtml,
  sanitizeClinicalNullable,
} from '../src/shared/rich-text';

describe('Clinical Rich-Text Sanitizer & Backward Compatibility', () => {
  it('blocks XSS payloads (<script>, <img onerror>, javascript: links, style, onclick, svg, iframe) while preserving allowlisted tags with zero attributes', () => {
    const dirty = [
      '<h1 class="big" style="color:red" onclick="alert(1)">Resumo Clínico</h1>',
      '<p data-x="1" onmouseover="evil()">Paciente apresentou <b>evolução positiva</b> e <i>melhora</i> <u>consistente</u>.</p>',
      '<script>alert("xss")</script>',
      '<img src="x" onerror="alert(2)" />',
      '<svg onload="alert(3)"><script>steal()</script></svg>',
      '<iframe src="https://evil.example"></iframe>',
      '<a href="javascript:alert(4)" onclick="alert(5)">Anotação externa</a>',
      '<ul style="list-style:none"><li onclick="x()">Sono regular</li><li>Redução de crises</li></ul>',
      '<ol><li>Retorno semanal</li></ol>',
      '<blockquote style="background:red">Relato literal do paciente.</blockquote>',
    ].join('');

    const sanitized = sanitizeClinicalHtml(dirty);

    // Zero dangerous tags, attributes, or executable payloads
    expect(sanitized).not.toMatch(/<script/i);
    expect(sanitized).not.toContain('alert(');
    expect(sanitized).not.toContain('steal(');
    expect(sanitized).not.toMatch(/<img/i);
    expect(sanitized).not.toMatch(/<svg/i);
    expect(sanitized).not.toMatch(/<iframe/i);
    expect(sanitized).not.toMatch(/<a\b/i);
    expect(sanitized).not.toContain('javascript:');
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).not.toContain('onclick');
    expect(sanitized).not.toContain('onmouseover');
    expect(sanitized).not.toContain('style=');
    expect(sanitized).not.toContain('class=');
    expect(sanitized).not.toContain('data-x=');

    // Allowlisted formatting preserved and normalized with zero attributes
    expect(sanitized).toContain('<h3>Resumo Clínico</h3>');
    expect(sanitized).toContain('<p>Paciente apresentou <strong>evolução positiva</strong> e <em>melhora</em> <u>consistente</u>.</p>');
    expect(sanitized).toContain('Anotação externa');
    expect(sanitized).toContain('<ul><li>Sono regular</li><li>Redução de crises</li></ul>');
    expect(sanitized).toContain('<ol><li>Retorno semanal</li></ol>');
    expect(sanitized).toContain('<blockquote>Relato literal do paciente.</blockquote>');

    // Every emitted tag must have strictly zero attributes
    const tags = Array.from(sanitized.matchAll(/<\/?([a-z0-9]+)([^>]*)>/gi));
    expect(tags.length).toBeGreaterThan(0);
    for (const [, tagName, attrs] of tags) {
      expect(['p', 'br', 'strong', 'em', 'u', 'ul', 'ol', 'li', 'h3', 'blockquote']).toContain(
        tagName!.toLowerCase(),
      );
      expect(attrs).toBe('');
    }
  });

  it('defeats nested/obfuscated script tags, HTML comments, and attribute-embedded > characters', () => {
    const obfuscated =
      '<!-- secret --><scr<script>ipt>alert(1)</script><img src="x" alt="a > b" onerror="alert(2)"><strong>Seguro</strong>';
    const sanitized = sanitizeClinicalHtml(obfuscated);

    expect(sanitized).not.toMatch(/<script/i);
    expect(sanitized).not.toMatch(/<img/i);
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).not.toContain('secret');
    expect(sanitized).toContain('<strong>Seguro</strong>');
  });

  it('returns empty string when input contains only XSS or empty formatting tags', () => {
    expect(sanitizeClinicalHtml('<script>alert(1)</script><img src=x onerror=alert(1)>')).toBe('');
    expect(sanitizeClinicalHtml('<p><br></p>')).toBe('');
    expect(sanitizeClinicalNullable('<p>   &nbsp; </p>')).toBeNull();
  });

  it('preserves legacy plain text with newlines and special characters (<, >, &) and renders safe HTML', () => {
    const legacyPlain = 'Paciente relata ansiedade < 3 meses & melhora > 50%.\nMantém sono regular.\n\nPlano: seguir semanal.';
    expect(sanitizeClinicalHtml(legacyPlain)).toBe(legacyPlain);

    const rendered = renderSafeClinicalHtml(legacyPlain);
    expect(rendered).toBe(
      '<p>Paciente relata ansiedade &lt; 3 meses &amp; melhora &gt; 50%.<br>Mantém sono regular.</p><p>Plano: seguir semanal.</p>',
    );
  });

  it('extracts clean plain text without HTML tags for previews and excerpts', () => {
    const rich = '<h3>Observações</h3><p>Paciente apresentou <strong>melhora</strong> no sono.</p><ul><li>Higiene do sono</li></ul>';
    const plain = extractPlainClinicalText(rich);
    expect(plain).not.toContain('<');
    expect(plain).not.toContain('>');
    expect(plain).toContain('Observações');
    expect(plain).toContain('Paciente apresentou melhora no sono.');
    expect(plain).toContain('Higiene do sono');
  });
});
