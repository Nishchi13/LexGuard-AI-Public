import { Fragment } from "react";

// Splits a heading into words that rise into place one after another when the
// heading scrolls into view. Pass lines as an array to break between them.
export default function SplitText({ as: Tag = "span", lines, className = "", delay = 0, ...rest }) {
  const list = Array.isArray(lines) ? lines : [lines];
  let index = 0;

  return (
    <Tag className={`split ${className}`.trim()} style={{ "--base": `${delay}ms` }} {...rest}>
      {list.map((line, lineIndex) => {
        const words = String(line.text ?? line).split(/\s+/).filter(Boolean);
        return (
          <span key={lineIndex} className={line.className}>
            {lineIndex > 0 && <br />}
            {words.map((word, wordIndex) => (
              <Fragment key={wordIndex}>
                <span className="w">
                  <span style={{ "--i": index++ }}>{word}</span>
                </span>
                {wordIndex < words.length - 1 ? " " : ""}
              </Fragment>
            ))}
          </span>
        );
      })}
    </Tag>
  );
}
