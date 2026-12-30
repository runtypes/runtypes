import Runtype, { type Parsed, type Static } from "./Runtype.ts"
import Spread from "./Spread.ts"
import type Result from "./result/Result.ts"
import FAILURE from "./utils-internal/FAILURE.ts"
import type HasSymbolIterator from "./utils-internal/HasSymbolIterator.ts"

declare const RuntypeName: unique symbol

type RuntypeBrand<B extends string> = {
	[RuntypeName]: {
		[k in B]: B
	}
}

// Recreate the intersection contributed by successive calls to `withBrand`.
type BrandIntersection<Names> = {
	[K in keyof Names]: (brand: RuntypeBrand<Names[K] & string>) => void
}[keyof Names] extends (brand: infer I) => void
	? I
	: never

/**
 * Removes the top-level runtype brands from a type, keeping its underlying value type.
 *
 * @example
 * ```ts
 * const Id = String.withBrand("Id")
 * type PublicId = Unbrand<Static<typeof Id>> // string
 * ```
 */
type Unbrand<T> = T extends { [RuntypeName]: infer Names }
	? T extends infer U & BrandIntersection<Names>
		? U
		: T
	: T

/**
 * Adds a brand to the inferred static type.
 *
 * Possible failures:
 *
 * - `TYPE_INCORRECT` with `detail` reporting the inner failure
 */
interface Brand<B extends string = string, R extends Runtype.Core = Runtype.Core>
	extends Runtype<
		// TODO: replace it by nominal type when it has been released
		// https://github.com/microsoft/TypeScript/pull/33038
		Static<R> & RuntypeBrand<B>,
		Parsed<R> & RuntypeBrand<B>
	> {
	tag: "brand"
	brand: B
	entity: R
	[Symbol.iterator]: R extends Runtype.Spreadable
		? HasSymbolIterator<R> extends true
			? () => Iterator<Spread<Brand<B, R>>>
			: never
		: never
}

const Brand = <B extends string, R extends Runtype.Core>(brand: B, entity: R): Brand<B, R> => {
	const base = {
		tag: "brand",
		brand,
		entity,
	} as Runtype.Base<Brand<B, R>>
	return Runtype.create<Brand<B, R>>(
		({ received, innerValidate, expected, parsing }): Result<any> => {
			const result = innerValidate({ expected: expected.entity, received, parsing })
			if (result.success) return result
			return FAILURE.TYPE_INCORRECT({ expected, received, detail: result })
		},
		Spread.asSpreadable(base),
	)
}

export default Brand
// eslint-disable-next-line import/no-named-export
export type { Unbrand }