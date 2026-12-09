/** Read PyPI's root info member without retaining its release inventory. */
export function projectInfoPrefixReader(): (
  bytes: Uint8Array,
) => Record<string, unknown> | undefined {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let index = 0;
  let depth = 0;
  let memberStart = 0;
  let hasMember = false;
  let inString = false;
  let escaped = false;

  return (bytes) => {
    text += decoder.decode(bytes, { stream: true });
    for (; index < text.length; index += 1) {
      const character = text.charAt(index);
      if (depth === 0) {
        if (/^[\t\r\n ]$/.test(character)) {
          continue;
        }
        if (character !== "{") {
          throw new SyntaxError("PyPI project JSON must start with an object");
        }
        depth = 1;
        memberStart = index + 1;
        continue;
      }
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (character === "\\") {
          escaped = true;
        } else if (character === '"') {
          inString = false;
        }
        continue;
      }
      if (character === '"') {
        inString = true;
      } else if (character === "{" || character === "[") {
        depth += 1;
      } else if (depth === 1 && (character === "," || character === "}")) {
        const memberText = text.slice(memberStart, index);
        if (memberText.trim() === "" && (character === "," || hasMember)) {
          throw new SyntaxError("Empty member in PyPI project JSON");
        }
        const member = JSON.parse(`{${memberText}}`) as Record<string, unknown>;
        if (character === "}" && text.slice(index + 1).trim() !== "") {
          throw new SyntaxError("Trailing text after PyPI project JSON");
        }
        if (Object.hasOwn(member, "info")) {
          return { info: member.info };
        }
        if (character === "}") {
          return {};
        }
        hasMember = true;
        memberStart = index + 1;
      } else if (character === "}" || character === "]") {
        depth -= 1;
        if (depth === 0) {
          throw new SyntaxError("Unexpected end of PyPI project JSON");
        }
      }
    }
    return undefined;
  };
}
