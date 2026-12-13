import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownContent } from '../components/common/MarkdownContent';
import { parseMarkdownBlocks } from '../utils/markdown';

describe('ShieldAI MarkdownContent Renderer', () => {
  it('renders bold text, bullet lists, numbered lists, inline code, and code blocks cleanly', () => {
    const sample = [
      '### Phishing Indicators',
      '',
      'Always verify the **registered domain** before clicking *any* link:',
      '',
      '- Check for `xn--` Punycode labels',
      '- Look for lookalike domains',
      '',
      '1. Hover to preview URLs',
      '2. Verify via official bookmarks',
      '',
      '```bash',
      'dig +short example.com',
      '```',
    ].join('\n');

    const blocks = parseMarkdownBlocks(sample);
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'ul', 'ol', 'code']);

    const html = renderToStaticMarkup(<MarkdownContent content={sample} />);
    expect(html).toContain('<strong');
    expect(html).toContain('registered domain</strong>');
    expect(html).toContain('<em');
    expect(html).toContain('any</em>');
    expect(html).toContain('<ul');
    expect(html).toContain('<ol');
    expect(html).toContain('<pre');
    expect(html).toContain('dig +short example.com');
    expect(html).not.toContain('**registered domain**');
  });

  it('neutralizes script tags and unsafe javascript: markdown links', () => {
    const malicious =
      'Click [bad link](javascript:alert(1)) or inspect <script>alert(1)</script> safely.';
    const html = renderToStaticMarkup(<MarkdownContent content={malicious} />);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('href="javascript:');
  });
});
