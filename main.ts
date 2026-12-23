// JSONL object filter (Node 22, standard library only).
//
// The grader runs this program with no argument: the input is the only
// file in /input, named <id>.in, and the answer goes to /output/<id>.out.
// A line ends at LF (0x0A) and nowhere else, so a CR stays part of its
// line. A line passes when the whole of it is one RFC 8259 JSON value
// whose top level is an object; passing lines are written byte for byte
// as read, each followed by one LF. Everything else is dropped. The
// output file is always written, even when it ends up empty.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;
const CR = 0x0d;
const TAB = 0x09;
const SPACE = 0x20;
const OPEN_BRACE = 0x7b;
const CLOSE_BRACE = 0x7d;

// JSON white space inside a line: space, tab and CR. (LF ends the line,
// so it never appears inside one.) Any other byte beside the value --
// a no-break space, a form feed, a NUL -- makes the line malformed, and
// the checks below drop it: either it is the first non-white-space byte
// and is not "{", or JSON.parse rejects it.
function isJsonWhitespace(byte: number): boolean {
  return byte === SPACE || byte === TAB || byte === CR;
}

// True when the line buf[start..end) is a single JSON object. The first
// non-white-space byte must be "{" -- that alone drops arrays, strings,
// numbers, true, false, null and blank lines without parsing them.
// JSON.parse then decides the rest exactly as the RFC 8259 grammar
// does: duplicate keys, an empty key, "__proto__", numbers judged by
// form (1e400, -0, 9007199254740993 pass; 01, +1, 1., .5 do not), lone
// surrogate escapes pass, raw control characters in strings, unknown
// escapes, trailing commas and trailing content all fail.
function isObjectLine(buf: Buffer, start: number, end: number): boolean {
  let i = start;
  while (i < end && isJsonWhitespace(buf[i])) i++;
  if (i >= end || buf[i] !== OPEN_BRACE) return false;
  // Symmetrically, the last non-white-space byte of an object line is
  // "}". Checking it rejects truncated lines and trailing content
  // ({"a":1},  {"a":1} // note) without paying for a parse. It can
  // only reject lines JSON.parse would reject anyway: a valid object
  // ends with "}" followed by nothing but white space.
  let j = end - 1;
  while (j > i && isJsonWhitespace(buf[j])) j--;
  if (buf[j] !== CLOSE_BRACE) return false;
  let value: unknown;
  try {
    value = JSON.parse(buf.toString("utf8", start, end));
  } catch {
    return false;
  }
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function main(): void {
  const names = readdirSync("/input").filter((name) => name.endsWith(".in"));
  if (names.length === 0) return;
  names.sort();
  const inputName = names[0];
  const id = inputName.slice(0, -".in".length);
  const data = readFileSync(join("/input", inputName));

  const out: Buffer[] = [];
  const newline = Buffer.from([LF]);
  let lineStart = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] !== LF) continue;
    // Line is data[lineStart..i); the LF itself is not part of it.
    if (isObjectLine(data, lineStart, i)) {
      out.push(data.subarray(lineStart, i), newline);
    }
    lineStart = i + 1;
  }
  // A last line with no LF after it still counts. When the file ends
  // with an LF (or is empty) lineStart == data.length and no further
  // line follows, so nothing more is considered.
  if (lineStart < data.length && isObjectLine(data, lineStart, data.length)) {
    out.push(data.subarray(lineStart, data.length), newline);
  }

  mkdirSync("/output", { recursive: true });
  writeFileSync(join("/output", id + ".out"), Buffer.concat(out));
}

main();
