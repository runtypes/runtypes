import Array from "./Array.ts"
import Boolean from "./Boolean.ts"
import Intersect from "./Intersect.ts"
import Lazy from "./Lazy.ts"
import Literal from "./Literal.ts"
import Null from "./Null.ts"
import Number from "./Number.ts"
import Object from "./Object.ts"
import Record from "./Record.ts"
import type Runtype from "./Runtype.ts"
import { type Parsed, type Static } from "./Runtype.ts"
import String from "./String.ts"
import Template from "./Template.ts"
import Tuple from "./Tuple.ts"
import Union from "./Union.ts"
import { assert, assertEquals, assertFalse } from "@std/assert"

Deno.test("Lazy", async t => {
	await t.step("assignable to Runtype with Union", () => {
		const primitives = Union(String, Number, Boolean, Null)
		type Primitives = Static<typeof primitives>
		const lazyPrimitives: Runtype<Primitives> = Lazy(() => primitives)

		assert(lazyPrimitives.guard("hello"))
		assert(lazyPrimitives.guard(42))
		assert(lazyPrimitives.guard(true))
		assert(lazyPrimitives.guard(null))
		assertFalse(lazyPrimitives.guard(undefined))
	})

	await t.step("recursive JSON schema typed as Runtype", () => {
		const primitives = Union(String, Number, Boolean, Null)
		type Primitives = Static<typeof primitives>
		type Json = Primitives | Json[] | { [key: string]: Json }
		const Json: Runtype<Json> = Lazy(() => Union(primitives, Array(Json), Record(String, Json)))
		const NullableJson = Json.nullable()

		assert(Json.guard({ a: [1, "two", false, null, { nested: [] }] }))
		assert(NullableJson.guard(null))
		assertFalse(Json.guard({ bad: undefined }))
	})

	await t.step(
		"recursive Object, Intersect, Tuple, Constraint, Brand, and Parser typed as Runtype",
		() => {
			type Tree = { value: string; children: Tree[] }
			const Tree: Runtype<Tree> = Lazy(() => Object({ value: String, children: Array(Tree) }))
			assert(Tree.guard({ value: "root", children: [{ value: "leaf", children: [] }] }))

			type Linked = { id: number } & { next: Linked | null }
			type LinkedParsed = { next: LinkedParsed | null }
			const Linked: Runtype<Linked, LinkedParsed> = Lazy(() =>
				Intersect(Object({ id: Number }), Object({ next: Linked.nullable() })),
			)
			assert(Linked.guard({ id: 1, next: { id: 2, next: null } }))

			type NestedTuple = [string, NestedTuple | null]
			const NestedTuple: Runtype<NestedTuple> = Lazy(() => Tuple(String, NestedTuple.nullable()))
			assert(NestedTuple.guard(["a", ["b", null]]))

			const Positive = Number.withConstraint(n => n > 0)
			const lazyPositive: Runtype<number> = Lazy(() => Positive)
			assert(lazyPositive.guard(5))
			assertFalse(lazyPositive.guard(-1))

			const ExactAnswer = Number.withConstraint<42>(n => n === 42)
			const lazyAnswer: Runtype<42> = Lazy(() => ExactAnswer)
			assert(lazyAnswer.guard(42))

			const Branded = String.withBrand("Id")
			type Branded = Static<typeof Branded>
			const lazyBranded: Runtype<Branded> = Lazy(() => Branded)
			assert(lazyBranded.guard("abc"))

			const ParsedNum = String.withParser(s => globalThis.Number(s))
			const lazyParsed: Runtype<Static<typeof ParsedNum>, Parsed<typeof ParsedNum>> = Lazy(
				() => ParsedNum,
			)
			assertEquals(lazyParsed.parse("123"), 123)

			const Greeting = Template("hi ", Literal("there"))
			const lazyGreeting: Runtype<`hi there`> = Lazy(() => Greeting)
			assert(lazyGreeting.guard("hi there"))

			const stringTag: "string" = String.or(Number).alternatives[0].tag
			const optionalTag: "string" = String.optional().underlying.tag
			assertEquals(stringTag, "string")
			assertEquals(optionalTag, "string")
		},
	)

	await t.step("preserves parsed cycles through Union", () => {
		type Node = { name: string; next: Node | null }
		const Node: Runtype<Node> = Lazy(() =>
			Object({ name: String.withParser(s => s.trim()), next: Node.nullable() }),
		)
		const input: Node & { extra?: number } = { name: " root ", extra: 1, next: null }
		input.next = input
		const parsed = Node.parse(input)
		assertEquals(parsed.name, "root")
		assertEquals("extra" in parsed, false)
		assertEquals(parsed.next === parsed, true)
		assertEquals(parsed === input, false)
	})

	await t.step("preserves parsed cycles through Array and Tuple", () => {
		type Tree = { name: string; children: Tree[] }
		const Tree: Runtype<Tree> = Lazy(() =>
			Object({ name: String.withParser(s => s.trim()), children: Array(Tree) }),
		)
		const treeInput: Tree = { name: " root ", children: [] }
		treeInput.children.push(treeInput)
		const parsedTree = Tree.parse(treeInput)
		assertEquals(parsedTree.name, "root")
		assertEquals(parsedTree.children[0] === parsedTree, true)
		assertEquals(parsedTree.children[0] === treeInput, false)

		type Pair = { name: string; pair: [string, Pair] }
		const Pair: Runtype<Pair> = Lazy(() =>
			Object({ name: String.withParser(s => s.trim()), pair: Tuple(String, Pair) }),
		)
		const pairInput = { name: " root ", pair: undefined as unknown as [string, Pair] }
		pairInput.pair = ["self", pairInput]
		const parsedPair = Pair.parse(pairInput)
		assertEquals(parsedPair.name, "root")
		assertEquals(parsedPair.pair[1] === parsedPair, true)
		assertEquals(parsedPair.pair[1] === pairInput, false)
	})

	await t.step("preserves parsed cycles across mutually recursive Lazy schemas", () => {
		type A = { name: string; bs: { [key: string]: B } }
		type B = { a: A }
		const A: Runtype<A> = Lazy(() =>
			Object({ name: String.withParser(s => s.trim()), bs: Record(String, B) }),
		)
		const B: Runtype<B> = Lazy(() => Object({ a: A }))
		const a: A & { extra?: number } = { name: " a ", extra: 1, bs: {} }
		const b: B = { a }
		a.bs.one = b
		const parsed = A.parse(a)
		assertEquals(parsed.name, "a")
		assertEquals("extra" in parsed, false)
		assertEquals(parsed.bs.one?.a === parsed, true)
		assertEquals(parsed === a, false)
		assertEquals(parsed.bs.one === b, false)
	})
})