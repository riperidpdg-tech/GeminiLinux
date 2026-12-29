import React, { useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

function extractNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function CodeBlock({
  language,
  children,
}: {
  language: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const rawText = extractNodeText(children).replace(/\n$/, '');
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via textarea for restricted contexts
      const ta = document.createElement('textarea');
      ta.value = rawText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="my-4 rounded-xl border border-black/[0.08] dark:border-white/[0.1] overflow-hidden bg-[#F4F5F7] dark:bg-[#17181B]">
      <div className="flex items-center justify-between gap-3 px-3.5 py-2 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#ECEEF1] dark:bg-[#202124]">
        <span className="font-mono text-xs font-medium text-[#5E6068] dark:text-[#A8ABB2] select-none">
          {language || 'teks'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#3584E4]"
          aria-label="Salin blok kode"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#1C6B48] dark:text-[#8FF0A4]" />
              <span>Disalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#5E6068] dark:text-[#A8ABB2]" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto p-3.5">
        <pre className="m-0 font-mono text-[13px] leading-[1.6]">{children}</pre>
      </div>
    </div>
  );
}

interface MarkdownRendererProps {
  content: string;
}

export const MarkdownRenderer = React.memo(function MarkdownRenderer({
  content,
}: MarkdownRendererProps) {
  const components: Components = useMemo(
    () => ({
      h1: ({ children }) => (
        <h1 className="text-[1.45rem] font-bold tracking-tight text-[#1F2024] dark:text-[#F2F2F4] mt-6 mb-3 first:mt-0 text-balance">
          {children}
        </h1>
      ),
      h2: ({ children }) => (
        <h2 className="text-[1.2rem] font-semibold tracking-tight text-[#1F2024] dark:text-[#F2F2F4] mt-5 mb-2.5 first:mt-0 text-balance">
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3 className="text-[1.05rem] font-semibold text-[#1F2024] dark:text-[#F2F2F4] mt-4 mb-2 first:mt-0">
          {children}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className="text-sm font-semibold text-[#1F2024] dark:text-[#F2F2F4] mt-3.5 mb-1.5">
          {children}
        </h4>
      ),
      p: ({ children }) => (
        <p className="text-[15px] leading-[1.68] text-[#1F2024] dark:text-[#E8EAEE] my-2.5 first:mt-0 last:mb-0">
          {children}
        </p>
      ),
      ul: ({ children }) => (
        <ul className="list-disc pl-6 my-2.5 space-y-1.5 text-[15px] leading-[1.65] text-[#1F2024] dark:text-[#E8EAEE]">
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol className="list-decimal pl-6 my-2.5 space-y-1.5 text-[15px] leading-[1.65] text-[#1F2024] dark:text-[#E8EAEE]">
          {children}
        </ol>
      ),
      li: ({ children }) => <li className="pl-0.5">{children}</li>,
      blockquote: ({ children }) => (
        <blockquote className="my-3.5 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-[#F2F2F4]/80 dark:bg-[#2A2A2D] px-4 py-3 text-[14px] text-[#3F4248] dark:text-[#D0D3DA]">
          {children}
        </blockquote>
      ),
      hr: () => (
        <hr className="my-5 border-0 border-t border-black/[0.08] dark:border-white/[0.09]" />
      ),
      a: ({ href, children }) => (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#1C71D8] dark:text-[#78B0F0] underline decoration-[#1C71D8]/40 dark:decoration-[#78B0F0]/40 underline-offset-2 hover:decoration-current transition-colors"
        >
          {children}
        </a>
      ),
      strong: ({ children }) => (
        <strong className="font-semibold text-[#111216] dark:text-white">{children}</strong>
      ),
      table: ({ children }) => (
        <div className="my-4 overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.1]">
          <table className="w-full text-left text-[13.5px] border-collapse tabular-nums">
            {children}
          </table>
        </div>
      ),
      thead: ({ children }) => (
        <thead className="bg-[#F2F2F4] dark:bg-[#2A2B2E] border-b border-black/[0.08] dark:border-white/[0.09]">
          {children}
        </thead>
      ),
      th: ({ children }) => (
        <th className="px-3.5 py-2.5 font-semibold text-[#1F2024] dark:text-[#F2F2F4] whitespace-nowrap">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="px-3.5 py-2.5 text-[#2E3036] dark:text-[#D8DBE2] border-t border-black/[0.06] dark:border-white/[0.06] align-top">
          {children}
        </td>
      ),
      pre: ({ children }) => {
        let lang = '';
        if (React.isValidElement<{ className?: string }>(children)) {
          const className = children.props.className || '';
          const match = className.match(/language-([\w+-]+)/);
          if (match) lang = match[1];
        }
        return <CodeBlock language={lang}>{children}</CodeBlock>;
      },
      code: ({ className, children, ...props }) => {
        const isBlock = typeof className === 'string' && (className.includes('hljs') || className.includes('language-'));
        if (isBlock) {
          return (
            <code className={className} {...props}>
              {children}
            </code>
          );
        }
        return (
          <code
            className="font-mono text-[0.87em] px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.1] text-[#1F2024] dark:text-[#F2F2F4]"
            {...props}
          >
            {children}
          </code>
        );
      },
      input: ({ type, checked, ...props }) => {
        if (type === 'checkbox') {
          return (
            <input
              type="checkbox"
              checked={checked}
              readOnly
              className="mr-2 align-middle accent-[#3584E4] dark:accent-[#62A0EA]"
              {...props}
            />
          );
        }
        return <input type={type} {...props} />;
      },
    }),
    []
  );

  return (
    <div className="min-w-0 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
