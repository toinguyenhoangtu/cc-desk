import { describe, expect, it } from "vitest";
import { acToken, applyCompletion, filterCommands } from "./autocomplete";

describe("acToken", () => {
  it("/ only at the start of the prompt", () => {
    expect(acToken("/re", 3)).toEqual({ kind: "/", q: "re", start: 0 });
    expect(acToken("/", 1)).toEqual({ kind: "/", q: "", start: 0 });
    expect(acToken("hi /re", 6)).toBeNull();
    expect(acToken("/review now", 11)).toBeNull();
  });

  it("@ after whitespace or at the start", () => {
    expect(acToken("foo @src/a", 10)).toEqual({ kind: "@", q: "src/a", start: 4 });
    expect(acToken("@", 1)).toEqual({ kind: "@", q: "", start: 0 });
    expect(acToken("a\n@x", 4)).toEqual({ kind: "@", q: "x", start: 2 });
  });

  it("@ inside a word is not a token", () => {
    expect(acToken("a@b", 3)).toBeNull();
    expect(acToken("mail me@x.com", 13)).toBeNull();
  });

  it("uses only the text before the caret", () => {
    expect(acToken("foo @src rest", 8)).toEqual({ kind: "@", q: "src", start: 4 });
  });
});

describe("filterCommands", () => {
  const cmds = [
    { name: "review", desc: "Xem lại code", src: "builtin" },
    { name: "anthropic-skills:fe-code-review", desc: "FE review", src: "plugin" },
    { name: "init", desc: "tạo CLAUDE.md, review sau", src: "builtin" },
  ];
  it("prefix (also after ':') first, then substring", () => {
    expect(filterCommands(cmds, "fe").map((c) => c.name)).toEqual(["anthropic-skills:fe-code-review"]);
    expect(filterCommands(cmds, "rev").map((c) => c.name)).toEqual(["review", "anthropic-skills:fe-code-review", "init"]);
  });
  it("caps at 120", () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ name: `c${i}`, desc: "", src: "x" }));
    expect(filterCommands(many, "")).toHaveLength(120);
  });
});

describe("applyCompletion", () => {
  it("inserts a command with a trailing space", () => {
    expect(applyCompletion("/re", 3, { kind: "/", q: "re", start: 0 }, "review")).toEqual({ text: "/review ", caret: 8 });
  });
  it("inserts a file and replaces the rest of the word", () => {
    expect(applyCompletion("xem @sr foo", 7, { kind: "@", q: "sr", start: 4 }, "src/a.ts")).toEqual({ text: "xem @src/a.ts  foo", caret: 14 });
  });
  it("folders keep no trailing space", () => {
    expect(applyCompletion("@s", 2, { kind: "@", q: "s", start: 0 }, "src/")).toEqual({ text: "@src/", caret: 5 });
  });
});
