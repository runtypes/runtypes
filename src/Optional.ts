import type Runtype from "./Runtype.ts"
import defineIntrinsics from "./utils-internal/defineIntrinsics.ts"

/**
 * A pseudo-runtype that is only usable in the context of `Object` properties. This works as the runtime counterpart of optional properties.
 *
 * ```typescript
 * const O = Object({ x: Number.optional() })
 * const O = Static<typeof O> // `{ x?: number }`
 * ```
 */
interface Optional<R extends Runtype.Core = Runtype.Core, D = any> {
	tag: "optional"
	/** @deprecated Use `.required()` to unwrap the property. */
	underlying: R
	default?: D
	/** Returns the original runtype, discarding any default. */
	required(): R
}

const Optional: {
	<R extends Runtype.Core>(underlying: R): Optional<R, never>
	<R extends Runtype.Core, D>(underlying: R, defaultValue: D): Optional<R, D>
	isOptional: (runtype: Runtype.Core | Optional) => runtype is Optional
} = Object.assign(
	(<R extends Runtype.Core, D>(...args: [underlying: R, defaultValue?: D]): Optional<R, D> =>
		defineIntrinsics(
			{
				tag: "optional",
				underlying: args[0],
				...(args.length === 2 ? { default: args[1] } : {}),
			},
			{ required: () => args[0] },
		)) as any,
	{
		isOptional: (runtype: Runtype.Core | Optional): runtype is Optional =>
			runtype.tag === "optional",
	},
)

export default Optional