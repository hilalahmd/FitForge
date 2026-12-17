import { z } from 'zod'
import { getGenAI } from '../../config/gemini.js'
import { decodeImageDataUri } from '../../middleware/upload.js'
import { consumeQuota, refundQuota } from '../../shared/security/quota.js'
import { AppError, notFound } from '../../shared/http/errors.js'
import TransformationRun from './transformationRun.model.js'

export const TIMELINES = {
  threeMonths: { label: '3 Months', phrase: 'about three months of consistent training: subtle, realistic progress' },
  sixMonths: { label: '6 Months', phrase: 'about six months of consistent training: noticeable, realistic progress' },
  oneYear: { label: '1 Year', phrase: 'about one year of consistent training: a clear but natural, achievable change' }
}
const GOAL_PHRASE = {
  'Lose Fat': 'lower body fat with a leaner, more defined look',
  'Build Muscle': 'more muscle mass with fuller shoulders, arms and chest',
  Both: 'lower body fat and more visible muscle'
}

const short = (max) => z.string().trim().min(1).max(max)
const pct = z.string().trim().max(12)
const analysisSchema = z.object({
  currentAnalysis: z.object({
    estimatedBodyFat: pct, bodyType: short(200), visibleStrengths: short(300), keyAreas: short(300)
  }),
  timelines: z.object({
    threeMonths: z.object({ projectedBodyFat: pct, keyChanges: short(400) }),
    sixMonths: z.object({ projectedBodyFat: pct, keyChanges: short(400) }),
    oneYear: z.object({ projectedBodyFat: pct, keyChanges: short(400) })
  })
})

const parse = (text) => {
  try {
    const r = analysisSchema.safeParse(JSON.parse(String(text).replace(/```json|```/gi, '').trim()))
    return r.success ? r.data : null
  } catch {
    return null
  }
}

/**
 * Projected images are cached in memory only (never in the database), keyed by run
 * and timeline, so a page refresh does not spend another generation.
 */
const IMAGE_CACHE_MS = 30 * 60 * 1000
const imageCache = new Map()
const cacheGet = (key) => {
  const hit = imageCache.get(key)
  if (!hit) return null
  if (Date.now() > hit.expires) { imageCache.delete(key); return null }
  return hit.url
}
const cacheSet = (key, url) => {
  if (imageCache.size >= 100) imageCache.delete(imageCache.keys().next().value)
  imageCache.set(key, { url, expires: Date.now() + IMAGE_CACHE_MS })
}
export const __clearTransformationCache = () => imageCache.clear()

/** POST /api/transformation/analyze — { image, goal, consent: true } */
export const analyzeTransformation = async (req, res) => {
  const { image, goal } = req.body
  const { buffer, mime } = await decodeImageDataUri(image, { maxBytes: 6 * 1024 * 1024 })
  if (!process.env.GEMINI_API_KEY) throw new AppError(503, 'The physique preview is not available right now')
  await consumeQuota(req.user, 'transform_analyze')

  const prompt = `You are a supportive fitness coach looking at one full-body photo.
The person's goal is: ${GOAL_PHRASE[goal]}.
Give an objective, kind assessment. Do not comment on attractiveness, identity, age or health conditions.
Respond ONLY with JSON in exactly this shape, no markdown:
{"currentAnalysis":{"estimatedBodyFat":"18-22%","bodyType":"...","visibleStrengths":"...","keyAreas":"..."},
 "timelines":{"threeMonths":{"projectedBodyFat":"...","keyChanges":"..."},
              "sixMonths":{"projectedBodyFat":"...","keyChanges":"..."},
              "oneYear":{"projectedBodyFat":"...","keyChanges":"..."}}}
If the photo does not show a person's body, respond with {"error":"no_person"}.`

  let analysis = null
  let noPerson = false
  try {
    const model = getGenAI().getGenerativeModel({ model: 'gemini-flash-latest' })
    const result = await model.generateContent([prompt, { inlineData: { data: buffer.toString('base64'), mimeType: mime } }])
    const text = result.response.text()
    noPerson = /"error"\s*:\s*"no_person"/.test(text)
    analysis = noPerson ? null : parse(text)
  } catch (err) {
    console.error('[transformation] analysis failed:', err?.message)
  }
  if (!analysis) {
    await refundQuota(req.user, 'transform_analyze')
    throw new AppError(noPerson ? 422 : 503, noPerson
      ? 'We could not see a full body in that photo. Try a well-lit, full-length photo.'
      : 'We could not analyse that photo. Please try again in a moment.')
  }
  for (const key of Object.keys(TIMELINES)) analysis.timelines[key].label = TIMELINES[key].label

  const run = await TransformationRun.create({ userId: req.user._id, goal, analysis })
  res.json({ success: true, runId: run._id, analysis })
}

/** POST /api/transformation/generate-image — { runId, timeline, image } */
export const generateTransformationImage = async (req, res) => {
  const { runId, timeline, image } = req.body
  const run = await TransformationRun.findOne({ _id: runId, userId: req.user._id })
  if (!run) throw notFound('This preview has expired. Please run the analysis again.')

  const key = `${run._id}:${timeline}`
  const cached = cacheGet(key)
  if (cached) return res.json({ success: true, imageUrl: cached, cached: true })

  const { buffer, mime } = await decodeImageDataUri(image, { maxBytes: 6 * 1024 * 1024 })
  if (!process.env.STABILITY_API_KEY) throw new AppError(503, 'Projected images are not available right now')
  await consumeQuota(req.user, 'transform_image')

  // The prompt is built here from fixed text; nothing the client sends goes into it.
  const prompt = `Photorealistic full-body photo of the same person in the same pose, clothing and background, after ${TIMELINES[timeline].phrase}, with ${GOAL_PHRASE[run.goal]}. Natural human proportions, realistic skin and lighting.`
  const form = new FormData()
  form.append('image', new Blob([buffer], { type: mime }), 'photo')
  form.append('prompt', prompt)
  form.append('negative_prompt', 'nudity, exaggerated muscles, distorted anatomy, different person, text, watermark')
  form.append('mode', 'image-to-image')
  form.append('strength', '0.6')
  form.append('model', 'sd3-medium')
  form.append('output_format', 'jpeg')

  let imageUrl = null
  try {
    const response = await fetch('https://api.stability.ai/v2beta/stable-image/generate/sd3', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.STABILITY_API_KEY}`, Accept: 'application/json' },
      body: form,
      signal: AbortSignal.timeout(60_000)
    })
    if (response.ok) {
      const data = await response.json()
      if (typeof data.image === 'string' && data.image.length < 12 * 1024 * 1024) imageUrl = `data:image/jpeg;base64,${data.image}`
    } else {
      console.error('[transformation] image provider returned', response.status)
    }
  } catch (err) {
    console.error('[transformation] image generation failed:', err?.message)
  }
  if (!imageUrl) {
    await refundQuota(req.user, 'transform_image')
    throw new AppError(503, 'We could not generate the projected image. Please try again shortly.')
  }

  cacheSet(key, imageUrl)
  await TransformationRun.updateOne({ _id: run._id }, { $addToSet: { imagesGenerated: timeline } })
  res.json({ success: true, imageUrl })
}
