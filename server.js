const express = require('express');
const multer  = require('multer');
const pdfParse = require('pdf-parse');

const app  = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());
app.use(express.static('public'));
const upload = multer({ storage: multer.memoryStorage() });

// ── Stop Words ─────────────────────────────────────────────────
const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','with',
  'by','from','up','about','into','through','during','is','are','was','were',
  'be','been','being','have','has','had','do','does','did','will','would',
  'could','should','may','might','shall','can','i','you','he','she','it',
  'we','they','what','which','who','this','that','these','those','my','your',
  'his','her','its','our','their','not','no','as','if','then','than','so',
  'each','more','most','other','some','such','only','same','very','just',
  'also','any','all','both','too','via','vs','ie','eg','re','per',
  'job','description','paste','looking','company','join','team','work',
  'working','role','position','opportunity','candidate','responsibilities',
  'requirements','qualifications','preferred','required','require','bonus',
  'plus','ideal','desired','related','field','minimum','seek','seeking',
  'basis','additional','general','ensure','within','across','following',
  'including','etc','must','well','apply','use','using','used','make',
  'new','get','one','two','three','first','please','key','day','days',
  'week','weeks','month','months','year','years','time','full','part',
  'level','high','low','entry','senior','junior','mid','lead',
  'strong','good','great','excellent','proven','solid','able',
  'knowledge','understanding','experience','experience','ability','degree',
  'effectively','efficiently','independently','closely','directly',
  'hands','passion','passionate','motivated','driven','eager','quick',
  'detail','oriented','track','record','various','multiple','complex',
  'large','scale','deep','broad','wide','growing','fast',
  'help','like','need','want','provide','support','build','building',
  'design','designing','implement','implementing','develop','developing',
  'create','creating','maintain','maintaining','manage','managing',
  'deliver','delivering','define','defining','identify','identifying',
  'drive','driving','enable','enabling','improve','improving',
  'lead','leading','run','running',
  'information','process','processes','system','systems','solution',
  'solutions','product','products','platform','service','services',
  'application','applications','environment','environments',
  'feature','features','task','tasks','goal','goals',
  'result','results','impact','member','members',
  'stakeholder','stakeholders','partner','partners','client','clients',
  'customer','customers','user','users','business','businesses',
  'organization','organizations','startup','industry','industries',
  'market','markets','domain','areas','area','way','ways','approach',
  'approaches','method','methods','strategy','best','practices','practice',
  'standard','standards','tools','tool','skills','skill','competencies',
  'expertise','proficiencies','set','sets','type','types','kind','sorts',
  'form','forms','aspect','aspects','perspective','perspectives','focus',
  'focused','overview','summary','background','context','objective',
  'mission','vision','value','values','culture','growth','initiative',
  'initiatives','priority','priorities','efforts','effort','workflow',
  'pipeline','cycle','lifecycle','roadmap','timeline','framework',
  'structure','concept','concepts','principle','principles','methodology',
  'methodologies','criteria','requirement','detail','details','insight',
  'insights','analytical','reporting','communication','written','verbal',
  'interpersonal','organizational','technical','non','cross','functional',
  'end','real','native','modern','current','latest','existing','next',
  'future','small','top','core','main','primary','secondary','critical',
  'essential','important','relevant','applicable','appropriate',
  'sufficient','significant','substantial','based','driven','first',
  'ready','data','000','100'
]);

// Additional noise to strip from missing keywords output only
const NOISE_WORDS = new Set([
  'overview','summary','background','context','objective','mission',
  'vision','value','values','culture','growth','strategy','initiative',
  'initiatives','priority','priorities','focus','efforts','effort',
  'workflow','pipeline','lifecycle','roadmap','timeline','framework',
  'structure','architecture','pattern','patterns','concept','concepts',
  'principle','principles','methodology','methodologies','criteria',
  'detail','details','insight','insights','analysis','reporting',
  'communication','written','verbal','interpersonal','organizational',
  'technical','non','cross','functional','end','real','fast',
  'driven','oriented','modern','current','latest','existing','future',
  'large','small','top','core','main','primary','secondary','key',
  'critical','essential','important','relevant','applicable'
]);

// ── Synonyms ───────────────────────────────────────────────────
const SYNONYMS = {
  'ml':'machine learning','ai':'artificial intelligence',
  'nlp':'natural language processing','js':'javascript','ts':'typescript',
  'py':'python','dl':'deep learning','cv':'computer vision',
  'oop':'object oriented','ui':'user interface','ux':'user experience',
  'db':'database','aws':'amazon web services','gcp':'google cloud',
  'k8s':'kubernetes','sklearn':'scikit-learn','tf':'tensorflow','pt':'pytorch',
  'html5':'html','css3':'css','es6':'javascript','node':'nodejs',
  'node.js':'nodejs','react.js':'react','vue.js':'vue','next.js':'nextjs',
  'postgres':'postgresql','mongo':'mongodb','llm':'large language model',
  'genai':'generative ai','rnn':'recurrent neural network',
  'cnn':'convolutional neural network','scrum':'agile',
  'github':'git','gitlab':'git','ci/cd':'continuous integration',
  'devops':'development operations'
};

// ── Skill Categories ───────────────────────────────────────────
const SKILL_CATEGORIES = {
  'Programming Languages': [
    'python','java','javascript','typescript','c++','c#','ruby','go',
    'rust','swift','kotlin','php','scala','r','matlab','perl','bash','shell'
  ],
  'ML & AI': [
    'tensorflow','pytorch','keras','scikit-learn','sklearn','numpy','pandas',
    'matplotlib','seaborn','opencv','xgboost','lightgbm','nltk','spacy',
    'huggingface','bert','gpt','llm','neural network','regression',
    'classification','clustering','reinforcement learning','generative ai',
    'machine learning','deep learning','computer vision','natural language processing'
  ],
  'Web & Frameworks': [
    'react','angular','vue','nodejs','express','django','flask','fastapi',
    'spring','laravel','nextjs','gatsby','svelte','jquery','asp.net'
  ],
  'Cloud & DevOps': [
    'aws','azure','gcp','docker','kubernetes','jenkins','terraform','ansible',
    'linux','git','ci/cd','heroku','vercel','railway','lambda','ec2','s3',
    'continuous integration','devops','google cloud'
  ],
  'Databases': [
    'mysql','postgresql','mongodb','redis','sqlite','oracle','cassandra',
    'dynamodb','firebase','elasticsearch','mariadb','bigquery','nosql'
  ],
  'Soft Skills': [
    'leadership','communication','teamwork','collaboration','analytical',
    'creative','adaptable','organized','management','mentoring',
    'presentation','negotiation','problem solving','critical thinking'
  ]
};

const SECTION_KEYWORDS = {
  experience:   ['experience','work history','employment','professional experience','career','worked'],
  education:    ['education','academic','degree','university','college','bachelor','master','phd','diploma'],
  skills:       ['skills','technical skills','competencies','expertise','proficiencies','technologies'],
  contact:      ['email','phone','linkedin','github','address','contact','@'],
  achievements: ['achievement','award','certification','honor','accomplishment','certified'],
  projects:     ['project','projects','portfolio','built','developed','created','deployed']
};

const ACTION_VERBS = [
  'achieved','improved','developed','built','created','designed','implemented',
  'managed','led','increased','reduced','optimized','delivered','launched',
  'automated','streamlined','coordinated','analyzed','resolved','engineered',
  'deployed','architected','scaled','migrated','integrated','mentored','trained'
];

const WEAK_PHRASE_REPLACEMENTS = {
  'worked on':           { verb: 'Developed',     example: 'Developed and deployed [X], improving [metric] by Y%' },
  'helped with':         { verb: 'Contributed to', example: 'Contributed to [X], resulting in Y% improvement' },
  'was responsible for': { verb: 'Managed',        example: 'Managed [X], delivering [outcome] on time' },
  'assisted in':         { verb: 'Implemented',    example: 'Implemented [X], reducing [issue] by Y%' },
  'participated in':     { verb: 'Drove',           example: 'Drove [X] initiative, achieving [outcome]' },
  'involved in':         { verb: 'Led',             example: 'Led [X] project, improving efficiency by Y%' },
  'duties included':     { verb: 'Delivered',       example: 'Delivered [X], increasing [metric] by Y%' },
  'responsible for':     { verb: 'Owned',           example: 'Owned [X] end-to-end, achieving [outcome]' }
};

const CLOUD_SKILLS = ['aws','azure','gcp','google cloud','docker','kubernetes','heroku','vercel','lambda'];

// ── Stemming ───────────────────────────────────────────────────
function stem(word) {
  word = word.toLowerCase().trim();
  const suffixes = [
    'ational','tional','ization','isation','ation','ness','ment','tion',
    'sion','ing','ies','ied','ers','ed','er','ly','al','ic','ful','ive','ous','ity','ty'
  ];
  for (const s of suffixes) {
    if (word.endsWith(s) && word.length > s.length + 2) return word.slice(0, word.length - s.length);
  }
  if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function resolveSynonym(w) { return SYNONYMS[w.toLowerCase()] || w.toLowerCase(); }

function extractKeywords(text) {
  return [...new Set(
    text.toLowerCase().replace(/[^\w\s+#.]/g, ' ').split(/\s+/)
      .filter(w => w.length > 2 && !STOP_WORDS.has(w))
      .map(resolveSynonym)
  )];
}

function keywordMatchesResume(kw, resumeText, resumeStems, resumeKeywords) {
  const k = resolveSynonym(kw.toLowerCase());
  if (resumeText.includes(k)) return true;
  if (resumeStems.has(stem(k))) return true;
  for (const [a, f] of Object.entries(SYNONYMS)) {
    if (f === k && resumeText.includes(a)) return true;
    if (a === k && resumeText.includes(f)) return true;
  }
  if (k.length > 4) for (const rk of resumeKeywords) if (rk.startsWith(k) || k.startsWith(rk)) return true;
  return false;
}

function categorizeSkills(text) {
  const lower = text.toLowerCase();
  const result = {};
  for (const [cat, skills] of Object.entries(SKILL_CATEGORIES)) {
    result[cat] = skills.filter(s => lower.includes(s));
  }
  return result;
}

// ── Bigram + Unigram Cosine Similarity ────────────────────────
function getBigrams(words) {
  const out = [];
  for (let i = 0; i < words.length - 1; i++) out.push(words[i] + '__' + words[i + 1]);
  return out;
}

function computeSimilarity(text1, text2) {
  const w1 = extractKeywords(text1);
  const w2 = extractKeywords(text2);
  if (!w1.length || !w2.length) return 0;

  const b1 = getBigrams(w1);
  const b2 = getBigrams(w2);

  const all1 = [...w1, ...w1, ...w1, ...b1];
  const all2 = [...w2, ...w2, ...w2, ...b2];

  const allTerms = [...new Set([...all1, ...all2])];
  const tf1 = {}, tf2 = {};
  all1.forEach(w => tf1[w] = (tf1[w] || 0) + 1);
  all2.forEach(w => tf2[w] = (tf2[w] || 0) + 1);

  const v1 = allTerms.map(t => (tf1[t] || 0) / all1.length);
  const v2 = allTerms.map(t => (tf2[t] || 0) / all2.length);

  const dot  = v1.reduce((s, v, i) => s + v * v2[i], 0);
  const mag1 = Math.sqrt(v1.reduce((s, v) => s + v * v, 0));
  const mag2 = Math.sqrt(v2.reduce((s, v) => s + v * v, 0));
  if (!mag1 || !mag2) return 0;
  return Math.min(100, Math.round((dot / (mag1 * mag2)) * 100));
}

// ── Resume Rewrite Assistant ───────────────────────────────────
function rewriteResume(resumeText) {
  const lines = resumeText.split('\n').map(l => l.trim()).filter(l => l.length > 15);
  const rewrites = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    let handled = false;

    for (const [phrase, replacement] of Object.entries(WEAK_PHRASE_REPLACEMENTS)) {
      if (lower.includes(phrase)) {
        const improved = line.replace(new RegExp(phrase, 'gi'), replacement.verb);
        rewrites.push({
          original: line,
          improved,
          tip: `Use "${replacement.verb}" → e.g. "${replacement.example}"`
        });
        handled = true;
        break;
      }
    }

    if (!handled && (line.startsWith('•') || line.startsWith('-') || line.startsWith('*') || /^\d+\./.test(line))) {
      if (!/\d+%|\d+x|\$[\d,]+|\d+\s?(users|clients|team|projects|hours|days)/i.test(line)) {
        const startsWithVerb = ACTION_VERBS.some(v => lower.includes(v));
        rewrites.push({
          original: line,
          improved: line,
          tip: startsWithVerb
            ? 'Add a measurable impact — e.g. "...improving efficiency by 25%" or "...serving 5,000+ users".'
            : 'Start with a strong action verb (e.g. Built, Engineered, Optimized) and add a measurable result.'
        });
        handled = true;
      }
    }

    if (rewrites.length >= 6) break;
  }

  return rewrites;
}

// ── Section Expansion Tips ─────────────────────────────────────
function expansionTips(sectionAnalysis, wordCount, resumeText) {
  const lower = resumeText.toLowerCase();
  const tips = [];

  if (wordCount < 400) {
    if (!sectionAnalysis.projects || !lower.includes('project')) {
      tips.push({ section: 'Projects', tip: 'Add 2–3 projects. For each include: what you built, tech stack used, and the measurable outcome (e.g. "reduced latency by 30%").' });
    }
    if (sectionAnalysis.experience && !/\d+%|\d+x|\$[\d,]+/i.test(resumeText)) {
      tips.push({ section: 'Experience', tip: 'Add impact metrics to each role — e.g. "Improved model accuracy by 18%" or "Automated pipeline saving 10 hrs/week".' });
    }
    if (!sectionAnalysis.achievements) {
      tips.push({ section: 'Certifications', tip: 'Add certifications like AWS Cloud Practitioner, Google ML Engineer, or Coursera Deep Learning to boost credibility.' });
    }
    if (!lower.includes('github') && !lower.includes('linkedin')) {
      tips.push({ section: 'Contact', tip: 'Add your GitHub and LinkedIn profile URLs — recruiters and ATS systems look for these.' });
    }
  }

  return tips;
}

// ── Quality Feedback ───────────────────────────────────────────
function analyzeQuality(resumeText) {
  const lower = resumeText.toLowerCase();
  const feedback = [];

  const foundVerbs = ACTION_VERBS.filter(v => lower.includes(v));
  if (foundVerbs.length < 3) {
    feedback.push({ type: 'warning', text: 'Use stronger action verbs: "Built", "Optimized", "Led", "Delivered", "Engineered".' });
  } else {
    feedback.push({ type: 'success', text: 'Good action verbs found: ' + foundVerbs.slice(0, 4).join(', ') + '.' });
  }

  const hasNumbers = /\d+%|\d+x|\$[\d,]+|\d+\s?(users|clients|team|projects|million|thousand)/i.test(resumeText);
  if (!hasNumbers) {
    feedback.push({ type: 'warning', text: 'Add measurable results — e.g. "Improved accuracy by 18%" or "Reduced costs by 40%".' });
  } else {
    feedback.push({ type: 'success', text: 'Good — your resume includes quantified achievements.' });
  }

  for (const [phrase, replacement] of Object.entries(WEAK_PHRASE_REPLACEMENTS)) {
    if (lower.includes(phrase)) {
      feedback.push({ type: 'error', text: `"${phrase}" → Replace with "${replacement.verb}". Example: "${replacement.example}"` });
      break;
    }
  }

  if (!/project|portfolio|built|developed|deployed/i.test(resumeText)) {
    feedback.push({ type: 'info', text: 'Add a Projects section — critical for tech roles and greatly boosts ATS score.' });
  } else {
    feedback.push({ type: 'success', text: 'Projects present — ensure each lists tech used and measurable impact.' });
  }

  return feedback;
}

// ── AI Suggestions ─────────────────────────────────────────────
function generateAISuggestions(resumeText, jobDescription, missingKeywords, sectionAnalysis, wordCount) {
  const lower    = resumeText.toLowerCase();
  const jobLower = jobDescription.toLowerCase();
  const suggestions = [];

  if (!sectionAnalysis.projects) {
    suggestions.push('Add 2–3 projects: each should list tech used and a measurable outcome (e.g. "Built X using Y, improving Z by 30%").');
  }

  const jobNeedsCloud = CLOUD_SKILLS.some(s => jobLower.includes(s));
  if (jobNeedsCloud) {
    const missing = CLOUD_SKILLS.filter(s => !lower.includes(s) && jobLower.includes(s));
    if (missing.length > 0) suggestions.push('Add missing cloud skills required: ' + missing.join(', ') + '.');
  }

  if (!lower.includes('github') && !lower.includes('portfolio')) {
    suggestions.push('Add your GitHub or portfolio link — shows real work and increases recruiter trust.');
  }

  if (missingKeywords.length > 8) {
    suggestions.push('Add missing job-specific skills to your resume: ' + missingKeywords.slice(0, 5).join(', ') + '.');
  }

  if (!/\d+%|\d+x|\$[\d,]+/i.test(resumeText)) {
    suggestions.push('Quantify achievements — e.g. "Increased performance by 30%" or "Reduced costs by $10K/month".');
  }

  if (wordCount < 300) {
    suggestions.push('Resume is short. Expand: add detailed project descriptions, impact metrics per role, and certifications.');
  }

  if (!lower.includes('certif')) {
    suggestions.push('Add certifications (AWS, Google Cloud, Coursera ML) to strengthen your candidacy for tech roles.');
  }

  return suggestions.slice(0, 5);
}

// ── Main Analysis ──────────────────────────────────────────────
function analyzeResume(resumeText, jobDescription) {
  const resumeLower    = resumeText.toLowerCase();
  const jobKeywords    = extractKeywords(jobDescription);
  const resumeKeywords = extractKeywords(resumeText);
  const resumeStems   = new Set(resumeKeywords.map(stem));

  const matchedKeywords = jobKeywords.filter(kw =>
    keywordMatchesResume(kw, resumeLower, resumeStems, resumeKeywords)
  );

  const missingKeywords = jobKeywords.filter(kw =>
    !keywordMatchesResume(kw, resumeLower, resumeStems, resumeKeywords) &&
    kw.length > 3 &&
    !NOISE_WORDS.has(kw) &&
    !/^\d+$/.test(kw) &&
    !/^(and|the|for|with|that|this|from|have|will|your|our|their|they|what|when|where|how|why|who|able|well|work|team|role|job|use|get|per|etc|new)$/.test(kw)
  );

  const sectionAnalysis = {};
  for (const [sec, kws] of Object.entries(SECTION_KEYWORDS)) {
    sectionAnalysis[sec] = kws.some(k => resumeLower.includes(k));
  }

  const resumeSkillCategories = categorizeSkills(resumeText);
  const jobSkillCategories    = categorizeSkills(jobDescription);

  const categoryMatch = {};
  for (const cat of Object.keys(SKILL_CATEGORIES)) {
    const required = jobSkillCategories[cat] || [];
    const found    = (resumeSkillCategories[cat] || []).filter(s => required.includes(s));
    categoryMatch[cat] = {
      required: required.length,
      found: found.length,
      skills: resumeSkillCategories[cat] || [],
      missingSkills: required.filter(s => !(resumeSkillCategories[cat] || []).includes(s))
    };
  }

  const allJobSkills      = Object.values(jobSkillCategories).flat();
  const matchedSkills     = allJobSkills.filter(s => resumeLower.includes(s));
  const skillMatchPercent = allJobSkills.length > 0 ? Math.round((matchedSkills.length / allJobSkills.length) * 100) : 0;
  const similarityScore   = computeSimilarity(resumeText, jobDescription);
  const wordCount         = resumeText.split(/\s+/).filter(w => w.length > 0).length;

  const keywordScore    = jobKeywords.length > 0 ? (matchedKeywords.length / jobKeywords.length) * 100 : 0;
  const sectionScore    = (Object.values(sectionAnalysis).filter(Boolean).length / Object.keys(sectionAnalysis).length) * 100;
  const experienceScore = sectionAnalysis.experience ? 100 : 0;
  const projectScore    = sectionAnalysis.projects   ? 100 : 0;
  let lengthScore = 100;
  if      (wordCount < 200)  lengthScore = 30;
  else if (wordCount < 300)  lengthScore = 60;
  else if (wordCount < 400)  lengthScore = 80;
  else if (wordCount > 1200) lengthScore = 70;

  const atsScore = Math.min(100, Math.round(
    keywordScore      * 0.40 +
    skillMatchPercent * 0.20 +
    experienceScore   * 0.20 +
    projectScore      * 0.10 +
    (sectionScore * 0.5 + lengthScore * 0.5) * 0.10
  ));

  const qualityFeedback      = analyzeQuality(resumeText);
  const aiSuggestions        = generateAISuggestions(resumeText, jobDescription, missingKeywords, sectionAnalysis, wordCount);
  const rewriteSuggestions   = rewriteResume(resumeText);
  const sectionExpansionTips = expansionTips(sectionAnalysis, wordCount, resumeText);

  const suggestions = [];
  if (!sectionAnalysis.contact)      suggestions.push({ type: 'error',   text: 'Add contact information (email, phone, LinkedIn).' });
  if (!sectionAnalysis.skills)       suggestions.push({ type: 'warning', text: 'Add a dedicated Skills section.' });
  if (!sectionAnalysis.experience)   suggestions.push({ type: 'error',   text: 'Include a Work Experience section.' });
  if (!sectionAnalysis.education)    suggestions.push({ type: 'warning', text: 'Add an Education section.' });
  if (!sectionAnalysis.projects)     suggestions.push({ type: 'warning', text: 'Add a Projects section — critical for tech roles.' });
  if (!sectionAnalysis.achievements) suggestions.push({ type: 'info',    text: 'Add certifications or achievements.' });
  if (wordCount < 300)  suggestions.push({ type: 'warning', text: 'Resume too short — expand with project details, metrics, and certifications.' });
  if (wordCount > 1200) suggestions.push({ type: 'warning', text: 'Resume too long — trim older roles and condense to 2 pages.' });
  if (atsScore >= 80)       suggestions.push({ type: 'success', text: 'Excellent match! Your resume aligns very well with this role.' });
  else if (atsScore >= 60)  suggestions.push({ type: 'info',    text: 'Good start. Add more matching keywords to push your score higher.' });
  else                      suggestions.push({ type: 'error',   text: 'Low match. Tailor your resume closely to this job description.' });

  return {
    atsScore,
    keywordScore: Math.round(keywordScore),
    sectionScore: Math.round(sectionScore),
    skillMatchPercent, similarityScore,
    matchedKeywords:     matchedKeywords.slice(0, 40),
    missingKeywords:     missingKeywords.slice(0, 30),
    categoryMatch, resumeSkillCategories, jobSkillCategories,
    allJobSkillsCount:   allJobSkills.length,
    matchedSkillsCount:  matchedSkills.length,
    sectionAnalysis, wordCount, suggestions, qualityFeedback,
    aiSuggestions, rewriteSuggestions, sectionExpansionTips
  };
}

app.post('/api/analyze', (req, res) => {
  const { resumeText, jobDescription } = req.body;
  if (!resumeText || !jobDescription) return res.status(400).json({ error: 'Both fields are required.' });
  res.json(analyzeResume(resumeText, jobDescription));
});

app.post('/api/analyze-pdf', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF uploaded.' });
    const { jobDescription } = req.body;
    if (!jobDescription) return res.status(400).json({ error: 'Job description is required.' });
    const pdfData = await pdfParse(req.file.buffer);
    const resumeText = pdfData.text;
    if (!resumeText || resumeText.trim().length < 50)
      return res.status(400).json({ error: 'Could not extract PDF text. Paste it instead.' });
    const result = analyzeResume(resumeText, jobDescription);
    result.extractedText = resumeText;
    res.json(result);
  } catch {
    res.status(500).json({ error: 'PDF parse failed. Paste text instead.' });
  }
});

app.listen(PORT, () => console.log(`✅ Running at http://localhost:${PORT}`));