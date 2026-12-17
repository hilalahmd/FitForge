/** True when an API error means "this needs a paid coaching plan" (402 / PLAN_REQUIRED). */
export const isPlanRequired = (err) => err?.status === 402 || err?.code === 'PLAN_REQUIRED'
