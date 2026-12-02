import React from "react";
import "./MarkdownText.css";

function renderInlineCode(text, keyPrefix) {
    const parts = String(text || "").split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
    return parts.map((part, index) => {
        if (part.startsWith("`") && part.endsWith("`") && part.length > 1) {
            return <code key={`${keyPrefix}-code-${index}`}>{part.slice(1, -1)}</code>;
        }
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return <strong key={`${keyPrefix}-bold-${index}`}>{part.slice(2, -2)}</strong>;
        }
        return <React.Fragment key={`${keyPrefix}-text-${index}`}>{part}</React.Fragment>;
    });
}

function renderTextBlock(text, keyPrefix) {
    const lines = String(text || "").split("\n");
    const blocks = [];
    const listItem = (line) => {
        const match = /^(\s*)(?:(\d+)\.\s+|[-*]\s+)(.*)$/.exec(line);
        return match ? {indent: match[1].replace(/\t/g, "    ").length, number: match[2], text: match[3]} : null;
    };
    let index = 0;
    const parseList = (indent) => {
        const first = listItem(lines[index]);
        const ordered = first.number !== undefined;
        const items = [];
        const start = ordered ? Number(first.number) : undefined;
        while (index < lines.length) {
            const item = listItem(lines[index]);
            if (!item || item.indent !== indent || (item.number !== undefined) !== ordered) break;
            const itemIndex = index++;
            const children = [renderInlineCode(item.text, `${keyPrefix}-item-${itemIndex}`)];
            while (index < lines.length) {
                const nested = listItem(lines[index]);
                if (nested && nested.indent > indent) {
                    children.push(parseList(nested.indent));
                } else if (lines[index].trim() && !nested && !/^\s*#{1,6}\s/.test(lines[index])
                    && lines[index].search(/\S/) > indent) {
                    children.push(<React.Fragment key={`${keyPrefix}-continuation-${index}`}><br />{renderInlineCode(lines[index].trim(), `${keyPrefix}-${index}`)}</React.Fragment>);
                    index += 1;
                } else break;
            }
            items.push(<li key={`${keyPrefix}-li-${itemIndex}`}>{children}</li>);
        }
        const Tag = ordered ? "ol" : "ul";
        return <Tag key={`${keyPrefix}-list-${index}-${indent}`} start={ordered ? start : undefined}>{items}</Tag>;
    };
    while (index < lines.length) {
        if (!lines[index].trim()) { index += 1; continue; }
        const heading = /^\s*(#{1,6})\s+(.+)$/.exec(lines[index]);
        if (heading) {
            const Tag = `h${heading[1].length}`;
            blocks.push(<Tag key={`${keyPrefix}-heading-${index}`}>{renderInlineCode(heading[2], `${keyPrefix}-${index}`)}</Tag>);
            index += 1;
            continue;
        }
        const item = listItem(lines[index]);
        if (item) { blocks.push(parseList(item.indent)); continue; }
        const paragraphIndex = index;
        const paragraph = [];
        while (index < lines.length && lines[index].trim() && !listItem(lines[index]) && !/^\s*#{1,6}\s/.test(lines[index])) {
            paragraph.push(<React.Fragment key={`${keyPrefix}-line-${index}`}>
                {paragraph.length > 0 && <br />}{renderInlineCode(lines[index], `${keyPrefix}-${index}`)}
            </React.Fragment>);
            index += 1;
        }
        blocks.push(<p key={`${keyPrefix}-p-${paragraphIndex}`}>{paragraph}</p>);
    }
    return blocks;
}

function normalizeCodeText(value) {
    let code = String(value || "")
        .replace(/^\s*\n/, "")
        .replace(/\n\s*$/, "")
        .replace(/\\n/g, "\n")
        .replace(/\r\n?/g, "\n");

    if (!code.includes("\n") && code.length > 90 && /[;{}]/.test(code)) {
        code = code
            .replace(/\s*{\s*/g, " {\n")
            .replace(/;\s*/g, ";\n")
            .replace(/\s*}\s*/g, "\n}\n")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    }

    return code;
}

const MarkdownText = ({children, className = ""}) => {
    const text = String(children || "").replace(/\r\n?/g, "\n");
    if (!text.trim()) return null;

    const parts = [];
    const fencePattern = /```([a-zA-Z0-9_+-]*)[ \t]*(?:\n)?([\s\S]*?)```/g;
    let lastIndex = 0;
    let match;

    while ((match = fencePattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push({type: "text", value: text.slice(lastIndex, match.index)});
        }
        parts.push({
            type: "code",
            language: match[1] || "",
            value: normalizeCodeText(match[2]),
        });
        lastIndex = fencePattern.lastIndex;
    }

    if (lastIndex < text.length) {
        parts.push({type: "text", value: text.slice(lastIndex)});
    }

    return (
        <div className={`markdown-text ${className}`.trim()}>
            {parts.map((part, index) => {
                if (part.type === "code") {
                    return (
                        <div className="markdown-code-block" key={`code-${index}`}>
                            {part.language && <span>{part.language}</span>}
                            <pre><code>{part.value}</code></pre>
                        </div>
                    );
                }
                return renderTextBlock(part.value, `text-${index}`);
            })}
        </div>
    );
};

export default MarkdownText;
