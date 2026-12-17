import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { v2 as cloudinary } from 'cloudinary'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

// Default folder or accept path from command-line argument
const customFolderArg = process.argv[2]
const WORKOUT_VIDEOS_DIR = customFolderArg 
  ? path.resolve(process.cwd(), customFolderArg)
  : path.resolve(__dirname, '../../frontend/public/videos/workouts')

const EXERCISE_DATA_FILE = path.resolve(__dirname, '../modules/progress/exerciseData.js')

function sanitize(str = '') {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '')
}

async function uploadWorkoutVideos() {
  console.log('🚀 Checking Cloudinary connection...')
  try {
    const ping = await cloudinary.api.ping()
    console.log('✅ Cloudinary connected successfully (status:', ping.status, ')')
  } catch (err) {
    console.error('❌ Cloudinary connection failed:', err.message)
    process.exit(1)
  }

  console.log(`📂 Scanning directory: ${WORKOUT_VIDEOS_DIR}`)
  if (!fs.existsSync(WORKOUT_VIDEOS_DIR)) {
    console.error(`❌ Directory not found at: ${WORKOUT_VIDEOS_DIR}`)
    process.exit(1)
  }

  const files = fs.readdirSync(WORKOUT_VIDEOS_DIR).filter(file => {
    return /\.(mp4|webm|mov|mkv)$/i.test(file)
  })

  if (files.length === 0) {
    console.log(`⚠️ No video files found in ${WORKOUT_VIDEOS_DIR}`)
    console.log(`💡 Put your .mp4 files into: ${WORKOUT_VIDEOS_DIR}`)
    return
  }

  console.log(`\n📹 Found ${files.length} workout video(s) to upload:\n` + files.map(f => `  - ${f}`).join('\n'))

  const uploadedResults = []

  for (const file of files) {
    const filePath = path.join(WORKOUT_VIDEOS_DIR, file)
    const baseName = path.parse(file).name
    // Clean public_id for Cloudinary (alphanumeric and dashes only)
    const safePublicId = baseName.replace(/[^a-zA-Z0-9_-]/g, '_')

    console.log(`\n⏳ Uploading: ${file}...`)
    try {
      const result = await cloudinary.uploader.upload(filePath, {
        resource_type: 'video',
        folder: 'fitforge/workouts',
        public_id: safePublicId,
        overwrite: true
      })

      console.log(`✅ Uploaded: ${file}`)
      console.log(`   URL: ${result.secure_url}`)
      
      uploadedResults.push({
        fileName: file,
        baseName,
        secureUrl: result.secure_url
      })
    } catch (uploadErr) {
      console.error(`❌ Failed to upload ${file}:`, uploadErr.message)
    }
  }

  console.log('\n=============================================')
  console.log(`🎉 Finished uploading ${uploadedResults.length} video(s)!`)
  console.log('=============================================')

  // Now dynamically match and update exerciseData.js
  if (fs.existsSync(EXERCISE_DATA_FILE) && uploadedResults.length > 0) {
    let content = fs.readFileSync(EXERCISE_DATA_FILE, 'utf-8')
    let matchedCount = 0

    // Parse PREDEFINED_EXERCISES objects from file
    // Strategy: For each exercise object in the file, check if any uploaded video matches by:
    // 1. Exact existing local path /videos/workouts/<fileName>
    // 2. id matching sanitized baseName
    // 3. name matching sanitized baseName
    for (const item of uploadedResults) {
      const { fileName, baseName, secureUrl } = item
      const localRef = `/videos/workouts/${fileName}`
      const cleanBase = sanitize(baseName)

      // 1. Replace existing local path if present
      if (content.includes(localRef)) {
        content = content.replaceAll(localRef, secureUrl)
        console.log(`🎯 Updated exact reference for: ${fileName}`)
        matchedCount++
        continue
      }

      // 2. Check if videoUrl already points to this URL
      if (content.includes(secureUrl)) {
        console.log(`ℹ️ Already has Cloudinary URL for: ${fileName}`)
        continue
      }

      // 3. Match against exercise by ID or Name
      // Regex to find each exercise block: { ... id: '...', name: '...', ... }
      const exerciseRegex = /\{[\s\S]*?id:\s*['"]([^'"]+)['"][\s\S]*?name:\s*['"]([^'"]+)['"][\s\S]*?\}/g
      let matchFound = false

      content = content.replace(exerciseRegex, (exerciseBlock, id, name) => {
        if (matchFound) return exerciseBlock

        const cleanId = sanitize(id)
        const cleanName = sanitize(name)

        const isMatch = 
          cleanBase.includes(cleanId) || 
          cleanBase.includes(cleanName) || 
          cleanName.includes(cleanBase) ||
          cleanId.includes(cleanBase)

        if (isMatch) {
          matchFound = true
          matchedCount++
          console.log(`🎯 Matched "${fileName}" to exercise: "${name}" (${id})`)

          // If exercise already has videoUrl, replace it
          if (/videoUrl:\s*['"][^'"]*['"],?/.test(exerciseBlock)) {
            return exerciseBlock.replace(/videoUrl:\s*['"][^'"]*['"]/, `videoUrl: '${secureUrl}'`)
          } else {
            // Insert videoUrl after equipment line
            if (/equipment:\s*['"][^'"]*['"],?/.test(exerciseBlock)) {
              return exerciseBlock.replace(
                /(equipment:\s*['"][^'"]*['"],?)/,
                `$1\n    videoUrl: '${secureUrl}',`
              )
            } else {
              // Fallback: insert after name
              return exerciseBlock.replace(
                /(name:\s*['"][^'"]*['"],?)/,
                `$1\n    videoUrl: '${secureUrl}',`
              )
            }
          }
        }
        return exerciseBlock
      })
    }

    fs.writeFileSync(EXERCISE_DATA_FILE, content, 'utf-8')
    console.log(`\n📝 Successfully linked ${matchedCount} exercise(s) in exerciseData.js`)
  }

  console.log('\n✨ Summary of Cloudinary Uploads:')
  console.table(uploadedResults.map(u => ({ File: u.fileName, CloudinaryURL: u.secureUrl })))
}

uploadWorkoutVideos().catch(err => {
  console.error('❌ Script failed with error:', err)
})
