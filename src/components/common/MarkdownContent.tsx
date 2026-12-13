import React from 'react';
import { parseMarkdownBlocks, renderInlineMarkdown } from '../../utils/markdown';

interface MarkdownContentProps {
  content: string;
  className?: string;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({ content, className = '' }) => {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className={`space-y-2.5 text-sm leading-relaxed text-[#E4E6EB] break-words ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="p-3 rounded bg-[#101114] border border-[#343840] overflow-x-auto text-xs font-mono text-[#D6D9DF] leading-relaxed"
            >
              <code>{block.content}</code>
            </pre>
          );
        }

        if (block.type === 'heading') {
          const sizeClass =
            block.level === 1
              ? 'text-base font-bold text-[#F2F2F3]'
              : block.level === 2
              ? 'text-[15px] font-semibold text-[#F2F2F3]'
              : 'text-sm font-semibold text-[#A8A0C8]';
          return (
            <p key={idx} className={`font-display pt-0.5 ${sizeClass}`}>
              {renderInlineMarkdown(block.content)}
            </p>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} className="space-y-1.5 pl-4 list-disc marker:text-[#A8A0C8]">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-relaxed">
                  {renderInlineMarkdown(item)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} className="space-y-1.5 pl-5 list-decimal marker:text-[#A8A0C8]">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-relaxed">
                  {renderInlineMarkdown(item)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineMarkdown(block.content)}
          </p>
        );
      })}
    </div>
  );
};
