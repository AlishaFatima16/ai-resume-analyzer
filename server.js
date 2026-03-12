const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

const upload = multer({ storage: multer.memoryStorage() });

const SECTION_KEYWORDS = {
  experience: ['experience', 'work history', 'employment', 'professional experience', 'career', 'worked'],
  education: ['education', 'academic', 'degree', 'university', 'college', 'bachelor', 'master', 'phd', 'diploma'],
  skills: ['skills', 'technical skills', 'competencies', 'expertise', 'proficiencies', 'technologies'],
  contact: ['email', 'phone', 'linkedin', 'github', 'address', 'contact', '@'],
  achievements: ['achievement', 'award', 'certification', 'honor', 'accomplishment', 'certified']
};

const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','with',
  'by','from','up','about','into','through','during','is','are','was',
  'were','be','been','being','have','has','had','do','does','did','will',
  'would','could','should','may','might','shall','can','i','you','he',
  'she','it','we','they','what','which','who','this','that','these',
  'those','my','your','his','her','its','our','their','not','no','as',
  'if','then','than','so','each','more','most','other','some','such',
  'only','same','very','just','also','any','all','both','very','too'
]);

function extractKeywords(text) {
  return [...new Set(
    text.toLowerCase()
      .replace(/[^\w\s+#.]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !STOP_WORDS.has(word))
  )];
}

function extractPhrases(text) {
  const phrases = [];
  const commonPhrases = [
    'machine learning', 'artificial intelligence', 'deep learning',
    'data analysis', 'project management', 'team leadership',
    'problem solving', 'critical thinking', 'attention to detail',
    'time management', 'communication skills', 'customer service',
    'software development', 'web development', 'mobile development',
    'agile methodology', 'scrum master', 'product management',
    'full stack', 'front end', 'back end', 'cloud computing',
    'data science', 'business intelligence', 'digital marketing'
  ];
  const lower = text.toLowerCase();
  commonPhrases.forEach(phrase => {
    if (lower.includes(phrase)) phrases.push(phrase);
  });
  return phrases;
}

function analyzeResume(resumeText, jobDescription) {
  const resumeLower = resumeText.toLowerCase();
  const jobKeywords = extractKeywords(jobDescription);
  const jobPhrases = extractPhrases(jobDescription);
  const resumeKeywords = extractKeywords(resumeText);

  // Keyword matching
  const matchedKeywords = jobKeywords.filter(kw => resumeLower.includes(kw));
  const missingKeywords = jobKeywords.filter(kw => !resumeLower.includes(kw));

  // Phrase matching
  const matchedPhrases = jobPhrases.filter(ph => resumeLower.includes(ph));
  const missingPhrases = jobPhrases.filter(ph => !resumeLower.includes(ph));

  // ATS keyword score
  const keywordScore = jobKeywords.length > 0
    ? (matchedKeywords.length / jobKeywords.length) * 100
    : 0;

  // Section analysis
  const sectionAnalysis = {};
  for (const [section, keywords] of Object.entries(SECTION_KEYWORDS)) {
    sectionAnalysis[section] = keywords.some(kw => resumeLower.includes(kw));
  }
  const sectionsPresent = Object.values(sectionAnalysis).filter(Boolean).length;
  const sectionScore = (sectionsPresent / Object.keys(sectionAnalysis).length) * 100;

  // Word count
  const wordCount = resumeText.split(/\s+/).filter(w => w.length > 0).length;

  // Length score
  let lengthScore = 100;
  if (wordCount < 200) lengthScore = 40;
  else if (wordCount < 300) lengthScore = 60;
  else if (wordCount < 400) lengthScore = 80;
  else if (wordCount > 1200) lengthScore = 70;
  else if (wordCount > 900) lengthScore = 85;

  // Overall ATS score
  const atsScore = Math.min(100, Math.round(
    keywordScore * 0.60 +
    sectionScore * 0.25 +
    lengthScore * 0.15
  ));

  // Suggestions
  const suggestions = [];
  if (!sectionAnalysis.contact) suggestions.push({ type: 'error', text: 'Add contact information (email, phone, LinkedIn profile).' });
  if (!sectionAnalysis.skills) suggestions.push({ type: 'warning', text: 'Add a dedicated Skills section to improve ATS detection.' });
  if (!sectionAnalysis.experience) suggestions.push({ type: 'error', text: 'Include a Work Experience section — it is critical for ATS systems.' });
  if (!sectionAnalysis.education) suggestions.push({ type: 'warning', text: 'Add an Education section with your degree and institution.' });
  if (!sectionAnalysis.achievements) suggestions.push({ type: 'info', text: 'Consider adding certifications or awards to stand out.' });
  if (wordCount < 300) suggestions.push({ type: 'warning', text: 'Resume is too short. Aim for at least 400–700 words for most roles.' });
  if (wordCount > 1200) suggestions.push({ type: 'warning', text: 'Resume is quite long. Consider trimming to keep it under 2 pages.' });
  if (missingKeywords.length > 5) suggestions.push({ type: 'warning', text: `Incorporate more job-specific keywords to improve your match score.` });
  if (atsScore >= 80) suggestions.push({ type: 'success', text: 'Great match! Your resume aligns well with the job description.' });
  else if (atsScore >= 60) suggestions.push({ type: 'info', text: 'Good start! Adding more matching keywords can push your score higher.' });
  else suggestions.push({ type: 'error', text: 'Low match. Tailor your resume more closely to the job description.' });

  return {
    atsScore,
    keywordScore: Math.round(keywordScore),
    sectionScore: Math.round(sectionScore),
    matchedKeywords: matchedKeywords.slice(0, 40),
    missingKeywords: missingKeywords.slice(0, 30),
    matchedPhrases,
    missingPhrases,
    sectionAnalysis,
    wordCount,
    suggestions,
    resumeTopKeywords: resumeKeywords.slice(0, 25)
  };
}

// Analyze plain text resume
app.post('/api/analyze', (req, res) => {
  const { resumeText, jobDescription } = req.body;
  if (!resumeText || !jobDescription) {
    return res.status(400).json({ error: 'Both resume text and job description are required.' });
  }
  const result = analyzeResume(resumeText, jobDescription);
  res.json(result);
});

// Upload and analyze PDF resume
app.post('/api/analyze-pdf', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF file uploaded.' });
    const jobDescription = req.body.jobDescription;
    if (!jobDescription) return res.status(400).json({ error: 'Job description is required.' });

    const pdfData = await pdfParse(req.file.buffer);
    const resumeText = pdfData.text;
    if (!resumeText || resumeText.trim().length < 50) {
      return res.status(400).json({ error: 'Could not extract text from PDF. Try copying and pasting the text instead.' });
    }

    const result = analyzeResume(resumeText, jobDescription);
    result.extractedText = resumeText;
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to parse PDF. Please try pasting the text instead.' });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Resume Analyzer running at http://localhost:${PORT}`);
});