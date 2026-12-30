import type { Unbrand } from "./Brand.ts"
import Literal from "./Literal.ts"
import Object from "./Object.ts"
import type { Parsed, Static } from "./Runtype.ts"
import String from "./String.ts"
import Failcode from "./result/Failcode.ts"
import { assert, assertObjectMatch } from "@std/assert"

Deno.test("Brand", async t => {
	await t.step("Unbrand preserves the underlying static and parsed types", () => {
		const Id = String.withParser(globalThis.Number).withBrand("Id").withBrand("Public")
		const input: Unbrand<Static<typeof Id>> = "42"
		const output: Unbrand<Parsed<typeof Id>> = Id.parse(input)
		const n: number = output
		assert(n === 42)

		const Status = Literal("open").withBrand("Status")
		const status: Unbrand<Static<typeof Status> | null> = "open"
		assert(status === "open")
		// @ts-expect-error: removing a brand does not widen a literal
		const other: Unbrand<Static<typeof Status>> = "closed"
	})

	await t.step("validates inner", async t => {
		assert(Literal(true).withBrand("True").check(true))
	})

	await t.step("represented by the brand string in error messages", async t => {
		assertObjectMatch(Object({}).exact().withBrand("Empty").inspect({ extra: true }), {
			message: "Expected Empty, but was incompatible",
			code: Failcode.TYPE_INCORRECT,
			detail: {
				message: "Expected exact {}, but was incompatible",
				code: Failcode.CONTENT_INCORRECT,
				details: {
					extra: {
						message: "Expected nothing, but was present",
						code: Failcode.PROPERTY_PRESENT,
					},
				},
			},
		})
	})
})