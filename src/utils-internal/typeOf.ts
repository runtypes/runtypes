const typeOf = (value: unknown): string => {
	const type = typeof value
	if (type === "object") {
		if (value === null) return "null"
		if (Array.isArray(value)) return "array"
		const prototype = globalThis.Object.getPrototypeOf(value)
		if (prototype === null) return "object"
		// The prototype doesn't always have `constructor`, e.g. when it was made by `Object.create(null)`.
		const name = prototype.constructor?.name ?? "Object"
		return name === "Object" ? "object" : name
	}
	return type
}

export default typeOf