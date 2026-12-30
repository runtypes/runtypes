import BigInt from "./BigInt.ts"
import Boolean from "./Boolean.ts"
import Intersect from "./Intersect.ts"
import Literal from "./Literal.ts"
import Number from "./Number.ts"
import { type Static } from "./Runtype.ts"
import String from "./String.ts"
import Template from "./Template.ts"
import Union from "./Union.ts"
import Failcode from "./result/Failcode.ts"
import ValidationError from "./result/ValidationError.ts"
import {
	assert,
	assertEquals,
	assertInstanceOf,
	assertObjectMatch,
	assertThrows,
} from "@std/assert"

Deno.test("template", async t => {
	await t.step("validates", async t => {
		const Owner = Union(Literal("Bob"), Literal("Jeff"))
		const Dog = Template`${Owner}'s dog`
		type Dog = Static<typeof Dog>
		const dogBob: Dog = "Bob's dog"
		assert(Dog.guard(dogBob))
		const catBob: Dog = "Bob's cat"
		assert(!Dog.guard(catBob))
		const dogJeff: Dog = "Jeff's dog"
		assert(Dog.guard(dogJeff))
		const dogAlice: Dog = "Alice's cat"
		assert(!Dog.guard(dogAlice))
	})

	await t.step("invalidates with correct error messages", async t => {
		const Owner = Union(Literal("Bob"), Literal("Jeff"))
		const Dog = Template(["", "'s dog"] as const, Owner)
		type Dog = Static<typeof Dog>
		// @ts-expect-error: This should fail.
		const catBob: Dog = "Bob's cat"
		const error0 = assertThrows(() => Dog.check(catBob))
		assertInstanceOf(error0, ValidationError)
		assertObjectMatch(error0, {
			message: 'Expected `${"Bob" | "Jeff"}\'s dog`, but was "Bob\'s cat"',
			failure: {
				code: Failcode.VALUE_INCORRECT,
			},
		})
		// @ts-expect-error: This should fail.
		const dogAlice: Dog = "Alice's cat"
		const error1 = assertThrows(() => Dog.check(dogAlice))
		assertInstanceOf(error1, ValidationError)
		assertObjectMatch(error1, {
			message: 'Expected `${"Bob" | "Jeff"}\'s dog`, but was "Alice\'s cat"',
			failure: {
				code: Failcode.VALUE_INCORRECT,
			},
		})
	})

	await t.step("supports convenient arguments form", async t => {
		const Owner = Union(Literal("Bob"), Literal("Jeff"))
		const Dog = Template(Owner, "'s dog")
		type Dog = Static<typeof Dog>
		const catBob: Dog = "Bob's dog"
		Dog.check(catBob)
	})

	await t.step("supports various inner runtypes", async t => {
		const DogCount = Template(
			Number,
			" ",
			Union(Template(Boolean, " "), Literal("")),
			String.withConstraint(s => s.toLowerCase() === "dogs"),
		)

		type DogCount = Static<typeof DogCount>
		DogCount.check("101 dogs")
		DogCount.check("101 Dogs")
		// @ts-expect-error: should fail
		assertThrows(() => DogCount.check("101dogs"))
		DogCount.check("101 false dogs")
		assertThrows(() => DogCount.check("101 cats"))
	})

	await t.step("emits TYPE_INCORRECT for values other than string", async t => {
		const Dog = Template("foo")
		const error = assertThrows(() =>
			Dog.check(
				// @ts-expect-error: should fail
				42,
			),
		)
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			message: 'Expected "foo", but was number',
			failure: {
				code: Failcode.TYPE_INCORRECT,
			},
		})
	})

	await t.step("validates multi-digit and zero bigints", async t => {
		const Id = Template("id-", BigInt)
		assert(Id.guard("id-1"))
		assert(Id.guard("id-12"))
		assert(Id.guard("id-0"))
		assert(Id.guard("id--42"))
		// @ts-expect-error: should fail
		assert(!Id.guard("id-1d"))
		// @ts-expect-error: should fail
		assert(!Id.guard("id-01"))
		assertEquals(Id.parse("id-12"), "id-12")
	})

	await t.step("parses a union with the alternative that matches the text", async t => {
		const Size = Template(Union(Number, Literal("auto")), "px")
		assertEquals(Size.parse("10px"), "10px")
		assertEquals(Size.parse("autopx"), "autopx")
		const Flag = Template(Union(Boolean, Literal("yes")))
		assertEquals(Flag.parse("yes"), "yes")
		assertEquals(Flag.parse("false"), "false")
	})

	await t.step("supports branded inner unions and intersects", async t => {
		const Side = Union(Literal("top"), Literal("left")).withBrand("Side")
		const Margin = Template("margin-", Side)
		assert(Margin.inspect("margin-top").success)
		assert(Margin.inspect("margin-left").success)
		assert(!Margin.inspect("margin-foo").success)
		assertEquals<string>(Margin.parse("margin-top"), "margin-top")

		const Answer = Intersect(
			Number.withConstraint(n => n === 42),
			String.withConstraint(s => s.length === 2),
		).withBrand("Answer")
		assert(Template("is-", Answer).inspect("is-42").success)
		assert(!Template("is-", Answer).inspect("is-0x2A").success)
	})

	await t.step("rejects text that doesn't match the pattern of an intersectee", async t => {
		const Positive = Intersect(
			Number,
			Number.withConstraint(n => !(n <= 0)),
		)
		const Size = Template(Positive, "px")
		assert(Size.guard("12px"))
		assert(!Size.inspect("0px").success)
		assert(!Size.inspect("px").success)
		assert(!Size.inspect("abcpx").success)
		assert(!Template(Intersect(Boolean, Boolean)).inspect("abc").success)

		const Id = Template("id-", Intersect(BigInt, BigInt))
		assert(Id.guard("id-12"))
		assert(!Id.inspect("id-abc").success)
		assert(
			!Template("id-", Union(Intersect(BigInt, BigInt), Literal("none"))).inspect("id-abc").success,
		)
	})

	await t.step("supports constrained inner unions", async t => {
		const received: unknown[] = []
		const Size = Union(Number, Literal("auto")).withConstraint(x => {
			received.push(x)
			return x === "auto" || 0 < x
		})
		const Width = Template("w-", Size)
		assert(Width.guard("w-10"))
		assert(Width.guard("w-auto"))
		assert(!Width.guard("w-0"))
		assertEquals(received, [10, "auto", 0])
	})

	await t.step("supports parsers on non-string inner runtypes", async t => {
		const Next = Template(
			"page-",
			Number.withParser(n => n + 1),
		)
		assert(Next.guard("page-1"))
		// @ts-expect-error: should fail
		assert(!Next.guard("page-x"))
		assertEquals(Next.parse("page-1"), "page-2")

		const Level = Union(Number, Literal("max")).withParser(x => (x === "max" ? 9 : x))
		assertEquals(Template("lv-", Level).parse("lv-max"), "lv-9")
		assertEquals(Template("lv-", Level).parse("lv-3"), "lv-3")

		const Failing = Number.withParser((n): number => {
			throw new Error(`${n}`)
		})
		assert(Template("x-", Failing).guard("x-1"))
		assert(!Template("x-", Failing).inspect("x-1").success)
	})

	await t.step("keeps the text of numbers that no parser changes", async t => {
		assertEquals(Template("v", Number).parse("v1.10"), "v1.10")
		assertEquals(Template("order-", Number).parse("order-00042"), "order-00042")
		assertEquals(
			Template("id-", Number).parse("id-12345678901234567890"),
			"id-12345678901234567890",
		)
		const Positive = Number.withConstraint(n => 0 < n)
		assertEquals(Template("v", Union(Positive, Literal("x"))).parse("v1.0"), "v1.0")
	})
})