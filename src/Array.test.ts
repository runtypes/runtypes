import Array from "./Array.ts"
import Number from "./Number.ts"
import Object from "./Object.ts"
import String from "./String.ts"
import Failcode from "./result/Failcode.ts"
import ValidationError from "./result/ValidationError.ts"
import {
	assertEquals,
	assert,
	assertInstanceOf,
	assertObjectMatch,
	assertThrows,
} from "@std/assert"

Deno.test("Array", async t => {
	await t.step("parses sparse elements in order and reports original indices", () => {
		const R = Array(Number.withParser(n => n + 1))
		const values: unknown[] = []
		values[2] = 10
		values[5] = 20
		globalThis.Object.defineProperty(values, "3", { value: "hidden" })
		assertEquals(R.parse(values), [11, 21])
		values[2] = values[5] = "bad"
		const result = R.inspect(values)
		assert(!result.success && result.code === Failcode.CONTENT_INCORRECT)
		assertEquals(globalThis.Object.keys(result.details), ["2", "5"])
	})
	await t.step("guard", async t => {
		const R = Array(Number)
		assert(R.guard([42]))
	})
	await t.step("withConstraint", async t => {
		const R = Array(Number).withConstraint(array => 0 < array.length)
		assert(R.guard([42]))
	})

	await t.step("array", async t => {
		const error = assertThrows(() => Array(Number).check([0, 2, "test"]))
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected number[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					2: {
						code: Failcode.TYPE_INCORRECT,
					},
				},
			},
		})
	})

	await t.step("array nested", async t => {
		const error = assertThrows(() =>
			Array(Object({ name: String })).check([{ name: "Foo" }, { name: false }]),
		)
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected { name: string; }[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					1: {
						code: Failcode.CONTENT_INCORRECT,
						details: {
							name: {
								code: Failcode.TYPE_INCORRECT,
							},
						},
					},
				},
			},
		})
	})

	await t.step("array null", async t => {
		const error = assertThrows(() => Array(Object({ name: String })).check([{ name: "Foo" }, null]))
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected { name: string; }[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					1: {
						code: Failcode.TYPE_INCORRECT,
					},
				},
			},
		})
	})

	await t.step("sparse array", async t => {
		// A hole is non-enumerable, so a sparse array must validate its present
		// elements without crashing.
		const array: number[] = [0]
		array[2] = 2
		assert(Array(Number).guard(array))
	})

	await t.step("sparse array with failure", async t => {
		const array: unknown[] = [0]
		array[2] = "test"
		const error = assertThrows(() => Array(Number).check(array))
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected number[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					2: {
						code: Failcode.TYPE_INCORRECT,
					},
				},
			},
		})
	})

	await t.step("readonly array", async t => {
		const error = assertThrows(() => Array(Number).asReadonly().check([0, 2, "test"]))
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected number[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					2: {
						code: Failcode.TYPE_INCORRECT,
					},
				},
			},
		})
	})

	await t.step("readonly array nested", async t => {
		const error = assertThrows(() =>
			Array(Object({ name: String }))
				.asReadonly()
				.check([{ name: "Foo" }, { name: false }]),
		)
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected { name: string; }[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					1: {
						code: Failcode.CONTENT_INCORRECT,
						details: {
							name: {
								code: Failcode.TYPE_INCORRECT,
							},
						},
					},
				},
			},
		})
	})

	await t.step("readonly array null", async t => {
		const error = assertThrows(() =>
			Array(Object({ name: String }))
				.asReadonly()
				.check([{ name: "Foo" }, null]),
		)
		assertInstanceOf(error, ValidationError)
		assertObjectMatch(error, {
			name: "ValidationError",
			message: "Expected { name: string; }[], but was incompatible",
			failure: {
				code: Failcode.CONTENT_INCORRECT,
				details: {
					1: {
						code: Failcode.TYPE_INCORRECT,
					},
				},
			},
		})
	})
})