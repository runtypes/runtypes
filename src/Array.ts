import Runtype, { type Parsed, type Static } from "./Runtype.ts"
import Spread from "./Spread.ts"
import type Failure from "./result/Failure.ts"
import FAILURE from "./utils-internal/FAILURE.ts"
import SUCCESS from "./utils-internal/SUCCESS.ts"
import defineIntrinsics from "./utils-internal/defineIntrinsics.ts"
import isNumberLikeKey from "./utils-internal/isNumberLikeKey.ts"

/**
 * Validates a value is an array of the given element type.
 *
 * Possible failures:
 *
 * - `TYPE_INCORRECT` for non-arrays
 * - `CONTENT_INCORRECT` with `details` reporting the failed elements
 */
interface Array<R extends Runtype.Core = Runtype.Core>
	extends Runtype<Static<R>[], Parsed<R>[]>,
		Iterable<Spread<Array<R>>> {
	tag: "array"
	element: R
	asReadonly: () => Array.Readonly<R>
}

namespace Array {
	// eslint-disable-next-line import/no-named-export, import/no-unused-modules
	export interface Readonly<R extends Runtype.Core = Runtype.Core>
		extends Runtype<readonly Static<R>[], readonly Parsed<R>[]>,
			Iterable<Spread<Readonly<R>>> {
		tag: "array"
		element: R
	}
}

const Array = <R extends Runtype.Core>(element: R): Array<R> => {
	const base = {
		tag: "array",
		element,
	} as Runtype.Base<Array<R>>
	return Runtype.create<Array<R>>(({ received, innerValidate, expected, parsing }) => {
		if (!globalThis.Array.isArray(received)) return FAILURE.TYPE_INCORRECT({ expected, received })

		const keys = globalThis.Object.keys(received).filter(isNumberLikeKey)
		const parsed: Parsed<R>[] | undefined = parsing ? [] : undefined
		let details: Failure.Details | undefined
		for (const key of keys) {
			const result = innerValidate({ expected: element, received: received[key], parsing })
			if (result.success) parsed?.push(result.value as Parsed<R>)
			else (details ??= {})[key] = result
		}
		if (details) return FAILURE.CONTENT_INCORRECT({ expected, received, details })
		return SUCCESS(parsed ?? received)
	}, Spread.asSpreadable(base)).with(self => defineIntrinsics({}, { asReadonly: () => self }))
}

export default Array