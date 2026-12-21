import Number from "./Number.ts"
import Object from "./Object.ts"
import Optional from "./Optional.ts"
import String from "./String.ts"
import { assertEquals, assertStrictEquals } from "@std/assert"

Deno.test("Optional", async t => {
	await t.step("required restores the original field without its default", () => {
		const Id = String.withParser(parseInt)
		const Base = Object({ id: Id.default(0), name: String.optional() })
		const Required = Base.extend({
			id: Base.fields.id.required(),
			name: Base.fields.name.required(),
		})
		assertStrictEquals(Required.fields.id, Id)
		assertEquals(Base.parse({}), { id: 0 })
		assertEquals(Required.guard({ name: "Ada" }), false)
		assertEquals(Required.guard({ id: "42" }), false)
		const parsed: { id: number; name: string } = Required.parse({ id: "42", name: "Ada" })
		assertEquals(parsed, { id: 42, name: "Ada" })
	})
	await t.step("", async t => {
		const OptionalNumber = Optional(Number)
		assertEquals(OptionalNumber.tag, "optional")
		assertEquals(OptionalNumber.underlying.tag, "number")
		const OptionalNumberShorthand = Number.optional()
		assertEquals(OptionalNumberShorthand.tag, "optional")
		assertEquals(OptionalNumberShorthand.underlying.tag, "number")
	})
})