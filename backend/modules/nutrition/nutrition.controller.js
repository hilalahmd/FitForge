import NutritionLog, { MEAL_SLOTS } from './nutrition.model.js';
import { dayIn, addDays, DEFAULT_TZ } from '../../shared/time.js';
import { badRequest } from '../../shared/http/errors.js';

const emptyLog = (userId, date) => ({
  user: userId, date, meals: MEAL_SLOTS.map(name => ({ name, items: [] })),
  waterIntake: 0, waterGoal: 3000, persisted: false
});

/**
 * Only today and the past two years can be written, in the user's own time zone,
 * so a client cannot create documents for arbitrary dates.
 */
const assertWritableDate = (user, date) => {
  const today = dayIn(new Date(), user.timezone || DEFAULT_TZ);
  if (date > addDays(today, 1) || date < addDays(today, -730)) throw badRequest('That date cannot be changed');
};

/** Creates the day's log with the default meal slots if it does not exist yet. */
const ensureLog = (userId, date) => NutritionLog.updateOne(
  { user: userId, date },
  { $setOnInsert: { user: userId, date, meals: MEAL_SLOTS.map(name => ({ name, items: [] })) } },
  { upsert: true }
);

/** GET /api/nutrition/:date — reading never creates a document. */
export const getLogByDate = async (req, res) => {
  const log = await NutritionLog.findOne({ user: req.user._id, date: req.params.date }).lean();
  res.status(200).json({ success: true, log: log || emptyLog(req.user._id, req.params.date) });
};

/** POST /api/nutrition/:date/meal/:mealIndex — { name, calories, protein, carbs, fat } */
export const addMealItem = async (req, res) => {
  const { date, mealIndex } = req.params;
  assertWritableDate(req.user, date);
  await ensureLog(req.user._id, date);
  const log = await NutritionLog.findOneAndUpdate(
    { user: req.user._id, date },
    { $push: { [`meals.${mealIndex}.items`]: { $each: [req.body], $slice: -100 } } },
    { returnDocument: 'after' }
  ).lean();
  res.status(200).json({ success: true, log });
};

/** DELETE /api/nutrition/:date/meal/:mealIndex/:itemId */
export const removeMealItem = async (req, res) => {
  const { date, mealIndex, itemId } = req.params;
  assertWritableDate(req.user, date);
  const log = await NutritionLog.findOneAndUpdate(
    { user: req.user._id, date },
    { $pull: { [`meals.${mealIndex}.items`]: { _id: itemId } } },
    { returnDocument: 'after' }
  ).lean();
  res.status(200).json({ success: true, log: log || emptyLog(req.user._id, date) });
};

const setField = (field) => async (req, res) => {
  const { date } = req.params;
  assertWritableDate(req.user, date);
  await ensureLog(req.user._id, date);
  const log = await NutritionLog.findOneAndUpdate(
    { user: req.user._id, date },
    { $set: { [field]: req.body.amount ?? req.body.goal } },
    { returnDocument: 'after' }
  ).lean();
  res.status(200).json({ success: true, log });
};

/** PUT /api/nutrition/:date/water — { amount } in ml */
export const updateWater = setField('waterIntake');
/** PUT /api/nutrition/:date/water-goal — { goal } in ml */
export const updateWaterGoal = setField('waterGoal');
