import { GoogleGenerativeAI } from '@google/generative-ai';

// 1. Analyze Endpoint (Using Gemini API)
export const analyzeTransformation = async (req, res) => {
  try {
    if (!req.user || req.user.status === 'suspended') {
      return res.status(403).json({ message: 'Active account required.' });
    }

    const { images, goal } = req.body; 
    
    if (!images || !images.front) {
      return res.status(400).json({ message: "Front image is required for analysis." });
    }

    // Image size guard — base64 has ~33% overhead, so 15MB base64 ≈ 10MB real file
    const MAX_BASE64_SIZE = 15 * 1024 * 1024 // 15MB base64 string limit
    if (images.front.length > MAX_BASE64_SIZE) {
      return res.status(400).json({ message: 'Image is too large. Please use an image under 10MB.' });
    }

    // Sanitize user-provided goal string against prompt injection
    const cleanGoal = typeof goal === 'string'
      ? goal.slice(0, 100).replace(/[^\w\s-]/gi, '').trim()
      : 'Athletic and fit physique';

    console.log("Analyzing image with Gemini...");

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const base64Data = images.front.replace(/^data:image\/\w+;base64,/, "");

    const prompt = `You are a professional body composition analyst.
Analyze this person's body based on their fitness goal: "${cleanGoal}".
IMPORTANT: Maintain strict safety guidelines. Provide objective, supportive fitness guidance.
Return ONLY a valid JSON object in this exact format, with NO markdown code blocks:
{
  "currentAnalysis": {
    "estimatedBodyFat": "XX%",
    "bodyType": "Brief description",
    "visibleStrengths": "E.g., Good shoulder width",
    "keyAreas": "Areas to focus on"
  },
  "timelines": {
    "threeMonths": {
      "label": "3 Months",
      "projectedBodyFat": "XX%",
      "keyChanges": "Subtle progress description",
      "imagePrompt": "A photorealistic full-body shot of a person. Goal: ${cleanGoal}. Very subtle 3 months workout progress. Natural human body."
    },
    "sixMonths": {
      "label": "6 Months",
      "projectedBodyFat": "XX%",
      "keyChanges": "Noticeable progress",
      "imagePrompt": "A photorealistic full-body shot of a person. Goal: ${cleanGoal}. Realistic 6 months natural fitness progress. Noticeably slimmer and toned."
    },
    "oneYear": {
      "label": "1 Year",
      "projectedBodyFat": "XX%",
      "keyChanges": "Major transformation",
      "imagePrompt": "A photorealistic full-body shot of a person. Goal: ${cleanGoal}. 1 year fitness progress. Very fit and athletic natural body."
    }
  }
}`;

    const result = await model.generateContent([
      prompt,
      { inlineData: { data: base64Data, mimeType: "image/jpeg" } }
    ]);

    let responseText = result.response.text();
    responseText = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
    
    const analysisJson = JSON.parse(responseText);

    res.json({ analysis: analysisJson });

  } catch (error) {
    console.error('Transformation Analysis error:', error);
    res.status(500).json({ message: 'Analysis failed. Please try again with a clear photo.' });
  }
}

// 2. Generate Image Endpoint (Stability AI SD3)
export const generateTransformationImage = async (req, res) => {
  try {
    if (!req.user || req.user.status === 'suspended') {
      return res.status(403).json({ message: 'Active account required.' });
    }

    const { prompt, originalImageBase64 } = req.body;

    if (!prompt || !originalImageBase64) {
      return res.status(400).json({ message: 'Image prompt and original photo are required.' });
    }

    // Image size guard
    const MAX_BASE64_SIZE = 15 * 1024 * 1024 // 15MB base64 string limit
    if (originalImageBase64.length > MAX_BASE64_SIZE) {
      return res.status(400).json({ message: 'Image is too large. Please use an image under 10MB.' });
    }

    const cleanPrompt = typeof prompt === 'string'
      ? prompt.slice(0, 500).replace(/[^\w\s.,-]/gi, '').trim()
      : '';

    if (!cleanPrompt) {
      return res.status(400).json({ message: 'Valid image prompt is required.' });
    }

    console.log("Generating image using Stability AI SD3 Image-to-Image...");

    // Clean base64 string and create Blob
    const base64Data = originalImageBase64.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, 'base64');
    const blob = new Blob([buffer], { type: 'image/jpeg' });

    // Prepare Multipart Form Data for SD3 API
    const formData = new FormData();
    formData.append('image', blob, 'image.jpg');
    formData.append('prompt', cleanPrompt);
    formData.append('mode', 'image-to-image');
    formData.append('strength', '0.65');
    formData.append('model', 'sd3-medium');
    formData.append('output_format', 'jpeg');

    const response = await fetch("https://api.stability.ai/v2beta/stable-image/generate/sd3", {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.STABILITY_API_KEY}`,
        Accept: 'application/json',
      },
      body: formData,
    });

    if (!response.ok) {
       const err = await response.text();
       console.error(`Stability API Error response: ${err}`);
       return res.status(502).json({ message: 'Upstream image generation service temporarily unavailable.' });
    }

    const data = await response.json();
    const base64Image = data.image;
    const imageUrl = `data:image/jpeg;base64,${base64Image}`;

    res.json({ imageUrl });

  } catch (error) {
    console.error('Stability AI Error:', error.message);
    res.status(500).json({ message: 'Failed to generate transformation image. Please try again shortly.' });
  }
}
