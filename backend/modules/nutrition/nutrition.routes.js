import express from 'express';
import { protect, restrictTo } from '../../middleware/authenticate.js';
import { validate, z, objectId, text, isoDate } from '../../middleware/validate.js';
import { writeLimiter } from '../../middleware/rateLimits.js';
import { getLogByDate, addMealItem, removeMealItem, updateWater, updateWaterGoal } from './nutrition.controller.js';

const router = express.Router();
router.use(protect, restrictTo('user', 'trainer', 'wellness_coach'));

const n = (max) => z.coerce.number().min(0).max(max);
const dateParam = z.object({ date: isoDate });
const mealParams = dateParam.extend({ mealIndex: z.coerce.number().int().min(0).max(3) });

router.get('/:date', validate({ params: dateParam }), getLogByDate);
router.post('/:date/meal/:mealIndex', writeLimiter, validate({
  params: mealParams,
  body: z.object({ name: text(100, 1), calories: n(5000), protein: n(500), carbs: n(1000), fat: n(500) })
}), addMealItem);
router.delete('/:date/meal/:mealIndex/:itemId', writeLimiter, validate({ params: mealParams.extend({ itemId: objectId }) }), removeMealItem);
router.put('/:date/water', writeLimiter, validate({ params: dateParam, body: z.object({ amount: z.coerce.number().int().min(0).max(10000) }) }), updateWater);
router.put('/:date/water-goal', writeLimiter, validate({ params: dateParam, body: z.object({ goal: z.coerce.number().int().min(500).max(10000) }) }), updateWaterGoal);

export default router;
