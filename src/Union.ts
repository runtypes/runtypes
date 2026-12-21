import Literal from "./Literal.ts"
import Runtype, { type Parsed, type Static } from "./Runtype.ts"
import Spread from "./Spread.ts"
import type Failure from "./result/Failure.ts"
import type Result from "./result/Result.ts"
import FAILURE from "./utils-internal/FAILURE.ts"
import type HasSymbolIterator from "./utils-internal/HasSymbolIterator.ts"
import SUCCESS from "./utils-internal/SUCCESS.ts"
import defineIntrinsics from "./utils-internal/defineIntrinsics.ts"
import sameValueZero from "./utils-internal/sameValueZero.ts"

/**
 * Validates that a value fulfills one of the given runtypes.
 *
 * Possible failures:
 *
 * - `TYPE_INCORRECT` with `details` reporting failures for each runtype
 */
interface Union<R extends readonly Runtype.Core[] = readonly Runtype.Core[]>
	extends Runtype<
		{ [K in keyof R]: R[K] extends Runtype.Core ? Static<R[K]> : unknown }[number],
		{ [K in keyof R]: R[K] extends Runtype.Core ? Parsed<R[K]> : unknown }[number]
	> {
	tag: "union"
	alternatives: R
	[Symbol.iterator]: R["length"] extends 1
		? R[0] extends Runtype.Spreadable
			? HasSymbolIterator<R[0]> extends true
				? () => Iterator<Spread<R[0]>>
				: never
			: never
		: never
	match: Match<R>
	/** Removes matching direct alternatives by reference, or by value for literals. */
	exclude<E extends Runtype.Core>(excluded: E): Union<Without<R, E>>
	/** Shorthand for `.exclude(Null)`. */
	nonNull(): Union<Without<R, Literal<null>>>
}

type Without<R extends readonly Runtype.Core[], E> = R extends readonly [
	infer H extends Runtype.Core,
	...infer T extends Runtype.Core[],
]
	? [H, E] extends [E, H]
		? Without<T, E>
		: [H, ...Without<T, E>]
	: R extends readonly []
		? []
		: R[number][]

const sameAlternative = (a: Runtype.Core, b: Runtype.Core) =>
	a === b ||
	(a.tag === "literal" &&
		b.tag === "literal" &&
		"value" in a &&
		"value" in b &&
		sameValueZero(a.value, b.value))

type Match<R extends readonly Runtype.Core[]> = <C extends Cases<R>>(
	...cases: C
) => Matcher<R, ReturnType<C[number]>>

type Matcher<R extends readonly Runtype.Core[], Z> = (
	value: { [K in keyof R]: Static<R[K]> }[number],
) => Z

type Cases<R extends readonly Runtype.Core[]> = { [K in keyof R]: Case<R[K], any> }

type Case<R extends Runtype.Core, Y> = (value: Parsed<R>) => Y

const Union = <R extends readonly Runtype.Core[]>(...alternatives: R): Union<R> => {
	const base = {
		tag: "union",
		alternatives,
	} as Runtype.Base<Union<R>>
	return Runtype.create<Union<R>>(
		({
			received,
			innerValidate,
			expected,
			parsing,
		}): Result<{ [K in keyof R]: R[K] extends Runtype ? Static<R[K]> : unknown }[number]> => {
			if (expected.alternatives.length === 0)
				return FAILURE.NOTHING_EXPECTED({ expected, received })

			const results: Result<any>[] = []
			const details: Failure.Details = {}
			for (let i = 0; i < expected.alternatives.length; i++) {
				// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
				const alternative = expected.alternatives[i]!
				const result = innerValidate({ expected: alternative, received, parsing })
				results.push(result)

				if (result.success) {
					return SUCCESS(parsing ? result.value : received)
				} else {
					details[i] = result
				}
			}

			return FAILURE.TYPE_INCORRECT({ expected, received, details })
		},
		Spread.asSpreadable(base),
	).with(self => {
		const exclude = <E extends Runtype.Core>(excluded: E) => {
			const remaining = self.alternatives.filter(r => !sameAlternative(excluded, r))
			return Union(...(remaining as Without<R, E>))
		}
		return defineIntrinsics(
			{},
			{
				exclude,
				nonNull: () => exclude(Literal(null)),
				match: ((...cases) =>
					value => {
						for (let i = 0; i < self.alternatives.length; i++) {
							// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
							const result = self.alternatives[i]!.inspect(value)
							// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
							if (result.success) return cases[i]!(result.value)
						}
						throw new Error("No alternatives were matched")
					}) satisfies Match<R>,
			},
		)
	})
}

export default Union