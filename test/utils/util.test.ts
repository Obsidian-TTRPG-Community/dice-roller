import { expect, test } from "vitest";
import type { Pos } from "obsidian";
import { samePosition } from "../../src/utils/util";

function position(start: number, end: number): Pos {
    return {
        start: { line: 0, col: start, offset: start },
        end: { line: 0, col: end, offset: end }
    };
}

test("samePosition matches separately allocated positions", () => {
    expect(samePosition(position(10, 20), position(10, 20))).toBe(true);
});

test("samePosition rejects positions with different starts", () => {
    expect(samePosition(position(10, 20), position(11, 20))).toBe(false);
});

test("samePosition rejects positions with different ends", () => {
    expect(samePosition(position(10, 20), position(10, 21))).toBe(false);
});
