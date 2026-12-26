import Intersect from "./Intersect.ts"
import Literal from "./Literal.ts"
import Number from "./Number.ts"
import Object from "./Object.ts"
import type Runtype from "./Runtype.ts"
import { type Parsed, type Static } from "./Runtype.ts"
import String from "./String.ts"
import Unknown from "./Unknown.ts"
import Failcode from "./result/Failcode.ts"
import ValidationError from "./result/ValidationError.ts"
import hasEnumerableOwn from "./utils-internal/hasEnumerableOwn.ts"
import isObject from "./utils-internal/isObject.ts"
import {
	assert,
	assertEquals,
	assertInstanceOf,
	assertObjectMatch,
	assertThrows,
} from "@std/assert"

Deno.test("Constraint", async t => {
	await t.step("withConstraint", async t => {
		const True = Literal(true)
		const YourRuntype = Unknown.withConstraint<true>(True.guard)
		type YourRuntype = Static<typeof YourRuntype>
		const x: YourRuntype = true
		// @ts-expect-error: should fail
		const y: YourRuntype = false
		assert(YourRuntype.guard(true))
		// @ts-expect-error: should fail
		assert(!YourRuntype.guard(false))
	})

	await t.step("withConstraint passed inline to a generic function", async t => {
		const fromRuntype = <T>(runtype: Runtype.Core<T>, value: unknown): T => runtype.check(value)
		const value = fromRuntype(
			Object({ n: Number }).withConstraint(x => x.n > 0),
			{ n: 1 },
		)
		const n: number = value.n
		assertEquals(n, 1)
	})

	await t.step("withGuard", async t => {
		const True = Literal(true)
		const YourRuntype = Unknown.withGuard(True.guard)
		type YourRuntype = Static<typeof YourRuntype>
		const x: YourRuntype = true
		// @ts-expect-error: should fail
		const y: YourRuntype = false
		assert(YourRuntype.guard(true))
		// @ts-expect-error: should fail
		assert(!YourRuntype.guard(false))
	})

	await t.step("withAssertion", async t => {
		const True = Literal(true)
		const YourRuntype = Unknown.withAssertion(True.assert)
		type YourRuntype = Static<typeof YourRuntype>
		const x: YourRuntype = true
		// @ts-expect-error: should fail
		const y: YourRuntype = false
		assert(YourRuntype.guard(true))
		// @ts-expect-error: should fail
		assert(!YourRuntype.guard(false))
	})

	await t.step("constraint standard message", async t => {
		const error = assertThrows(() =>
			Unknown.withConstraint(
				o => isObject(o) && hasEnumerableOwn("n", o) && typeof o.n === "number" && o.n > 3,
			)
				.withBrand("GreaterThan3")
				.check({ n: 0 }),
		)
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			message: "Expected GreaterThan3, but was incompatible",
			failure: {
				message: "Expected GreaterThan3, but was incompatible",
				code: Failcode.TYPE_INCORRECT,
				detail: {
					message: "Constraint failed",
					code: Failcode.CONSTRAINT_FAILED,
					thrown: undefined,
				},
			},
		})
	})

	await t.step("constraint custom message", async t => {
		const error = assertThrows(() =>
			Unknown.withConstraint(
				o =>
					(isObject(o) && hasEnumerableOwn("n", o) && typeof o.n === "number" && o.n > 3) ||
					"n must be > 3",
			)
				.withBrand("GreaterThan3")
				.check({ n: 0 }),
		)
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			message: "Expected GreaterThan3, but was incompatible",
			failure: {
				message: "Expected GreaterThan3, but was incompatible",
				code: Failcode.TYPE_INCORRECT,
				detail: {
					message: "Constraint failed: n must be > 3",
					code: Failcode.CONSTRAINT_FAILED,
					thrown: "n must be > 3",
				},
			},
		})
	})

	await t.step("with 1 parser before", async t => {
		const T = String.withParser(parseInt).withGuard(
			(x): x is 42 => typeof x === "number" && x === 42,
		)
		type TStatic = Static<typeof T>
		type TParsed = Parsed<typeof T>
		const x: TStatic = "42"
		const y: TParsed = 42
		assert(T.guard("42"))
		assert(
			!T.guard(
				// @ts-expect-error: should fail
				42,
			),
		)
		assertEquals(T.parse("42"), 42)
	})
	await t.step("with 2 parsers before", async t => {
		const T = String.withParser(parseInt)
			.withParser(globalThis.String)
			.withGuard((x): x is "42" => typeof x === "string" && x === "42")
		type TStatic = Static<typeof T>
		type TParsed = Parsed<typeof T>
		const x: TStatic = "42"
		const y: TParsed = "42"
		assert(T.guard("42"))
		assert(
			!T.guard(
				// @ts-expect-error: should fail
				42,
			),
		)
		assertEquals(T.parse("42"), "42")
	})
	await t.step("with 1 parser before and 1 parser after", async t => {
		const T = String.withParser(parseInt)
			.withGuard((x): x is 42 => typeof x === "number" && x === 42)
			.withParser(x => `${x}` as const)
		type TStatic = Static<typeof T>
		type TParsed = Parsed<typeof T>
		const x: TStatic = "42"
		const y: TParsed = "42"
		assert(T.guard("42"))
		assert(
			!T.guard(
				// @ts-expect-error: should fail
				42,
			),
		)
		assertEquals(T.parse("42"), "42")
	})
	await t.step("receives the parsed value even if the underlying runtype has already validated the same object", async t => {
		const User = Object({ name: String.withParser(name => name.trim()) })
		const NamedUser = User.withConstraint(user => user.name !== "")
		for (const T of [Intersect(User, NamedUser), Intersect(NamedUser, User)]) {
			assert(T.guard({ name: " John " }))
			assert(!T.guard({ name: " " }))
			assert(!T.inspect({ name: " " }).success)
			assertEquals(T.parse({ name: " John " }), { name: "John" })
		}
	})
})