import match, { when } from "./match.ts"
import Literal from "../Literal.ts"
import Number from "../Number.ts"
import String from "../String.ts"
import Unknown from "../Unknown.ts"
import { assert, assertEquals, assertThrows } from "@std/assert"

Deno.test("match", async t => {
	await t.step("works", async t => {
		const f = match(
			when([Literal(42), fortyTwo => fortyTwo / 2]),
			when([Number, n => n + 9]),
			when([String, s => s.length * 2]),
		)

		assert(f(42) === 21)
		assert(f(16) === 25)
		assert(f("yooo") === 8)
		// @ts-expect-error: must fail
		assertThrows(() => f(true), "No alternatives were matched")
	})

	await t.step("should not catch errors thrown by cases", async t => {
		const f = match(
			when(Number, n => {
				throw new Error(`Case failed: ${n}`)
			}),
			when(Unknown, () => "unknown"),
		)

		assertThrows(() => f(42), Error, "Case failed: 42")
		assertEquals(f("hello"), "unknown")
	})

	await t.step("should try the next case if a parser throws", async t => {
		const f = match(
			when(String.withParser(JSON.parse), json => json),
			when(String, str => str.length),
		)

		assertEquals(f("[42]"), [42])
		assertEquals(f("hello"), 5)
	})
})