import type { LexicalToken } from "src/lexer/lexer";
import { DiceRoller } from "./dice";
import { RenderTypes } from "./renderable";

class HungerDice extends DiceRoller {
    override getType() {
        return RenderTypes.HUNGER;
    }
    constructor(amount: number) {
        super(`${amount}d10`);
    }
    allowAverage(): boolean {
        return false;
    }
}

/**
 * Vampire: the Masquerade (V5) dice pool.
 *
 * Syntax: `XdvhY` — X d10s, of which Y (capped at X) are Hunger dice.
 * `Xdv` rolls a pool without Hunger dice.
 *
 * 6-10 count as successes; every pair of 10s counts as 4 successes
 * (a potential critical). A 10 on a Hunger die makes a critical messy,
 * a 1 on a Hunger die is a potential bestial failure.
 */
export class VampireRoller extends DiceRoller {
    pool: DiceRoller | null = null;
    hunger: HungerDice | null = null;
    constructor(public dice: string, lexeme?: LexicalToken) {
        super(dice, lexeme);
        const [, rolls = "1", hunger = "0"] =
            dice.match(/(\d+)[Dd]v(?:h(\d+))?/) ?? [];
        const hungerDice = Math.min(Number(hunger), Number(rolls));
        const regular = Number(rolls) - hungerDice;
        this.rolls = Number(rolls) || 1;
        if (regular > 0) this.pool = new DiceRoller(`${regular}d10`);
        if (hungerDice > 0) this.hunger = new HungerDice(hungerDice);
    }
    get #rollers(): DiceRoller[] {
        return [this.pool, this.hunger].filter(
            (roller): roller is DiceRoller => roller != null
        );
    }
    get #values(): number[] {
        return this.#rollers.flatMap((roller) => roller.resultArray ?? []);
    }
    get #hungerValues(): number[] {
        return this.hunger?.resultArray ?? [];
    }
    async roll() {
        await Promise.all(
            this.#rollers.map(async (roller) => {
                roller.shouldRender = this.shouldRender;
                await roller.roll();
            })
        );
    }
    rollSync() {
        for (const roller of this.#rollers) {
            roller.rollSync();
        }
        return this.#values;
    }
    get successes() {
        return this.#values.filter((value) => value >= 6).length;
    }
    get tens() {
        return this.#values.filter((value) => value === 10).length;
    }
    /** Two or more 10s => potential critical. */
    get critical() {
        return this.tens >= 2;
    }
    /** Critical including at least one Hunger 10 => potential messy critical. */
    get messy() {
        return this.critical && this.#hungerValues.includes(10);
    }
    /** A 1 on a Hunger die => potential bestial failure. */
    get bestial() {
        return this.#hungerValues.includes(1);
    }
    get result() {
        //Each pair of 10s counts as 4 successes instead of 2.
        return this.successes + Math.floor(this.tens / 2) * 2;
    }
    get display() {
        const parts: string[] = [];
        if (this.pool) parts.push(this.pool.display);
        if (this.hunger) {
            parts.push(
                `[${[...this.hunger.results]
                    .map(([, { display }]) => `${display}H`)
                    .join(", ")}]`
            );
        }
        return parts.join(", ");
    }
    getMaxPossible(): number {
        const rolls = (this.pool?.rolls ?? 0) + (this.hunger?.rolls ?? 0);
        return rolls + Math.floor(rolls / 2) * 2;
    }
    getMinPossible(): number {
        return 0;
    }
    allowAverage(): boolean {
        return false;
    }
    override canRender() {
        return this.#rollers.every((roller) => roller.canRender());
    }
}
